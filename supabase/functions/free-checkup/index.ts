// Deno Edge Function: the free Google profile check-up.
//   { action: "request", business, listing, phone? }  (signed-in client)
//     Gives the account a workspace if it has none, files the check-up as a
//     request in their dashboard, and emails them and the team. One per
//     account: asking again returns the existing request.
//   { action: "delivered", requestId }  (staff, after moving it to Review or
//     Delivered) Emails the client that their check-up is ready. Resend drops
//     a repeat within 24h (same idempotency key), so Review then Delivered
//     doesn't send twice.
// Needs the service-role key (workspace creation), so it never runs client-side.
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeadersFor } from "../_shared/cors.ts";
import { FREE_CHECKUP } from "../../../src/data/services.ts";
import { SUPPORT } from "../_shared/emailLayout.js";
import { checkupReadyEmail, checkupReceivedEmail, checkupTeamEmail } from "../_shared/checkupEmail.ts";

const LIMITS = { business: 120, listing: 500, phone: 40 };

const clean = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s && s.length <= max ? s : null;
};

// Logs instead of failing the request: the check-up is already saved and
// visible in the dashboard, so a mail outage shouldn't undo it.
async function send(to: string, mail: { subject: string; html: string; text: string }, key: string) {
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!resendKey) {
    console.warn("RESEND_API_KEY not set; email skipped:", mail.subject);
    return false;
  }
  const res = await fetch(Deno.env.get("RESEND_API_URL") ?? "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ from: "Socialio <noreply@socialio.io>", to: [to], reply_to: SUPPORT, ...mail }),
  });
  if (!res.ok) console.error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.ok;
}

// Same race-safe pattern as create-checkout-session: link only if still
// unlinked; the loser of a race deletes its org and uses the winner's.
async function ensureOrg(admin: SupabaseClient, profileId: string, current: string | null, name: string): Promise<string> {
  if (current) return current;
  const { data: org, error } = await admin.from("organizations").insert({ name }).select("id").single();
  if (error || !org) throw new Error(error?.message ?? "Failed to create workspace");
  const { data: linked, error: linkError } = await admin
    .from("profiles").update({ org_id: org.id }).eq("id", profileId).is("org_id", null).select("org_id");
  if (linkError || !linked?.length) {
    await admin.from("organizations").delete().eq("id", org.id);
    if (linkError) throw new Error(linkError.message);
    const { data: winner } = await admin.from("profiles").select("org_id").eq("id", profileId).single();
    if (!winner?.org_id) throw new Error("Failed to link workspace");
    return winner.org_id as string;
  }
  return org.id as string;
}

Deno.serve(async (req: Request) => {
  const cors = corsHeadersFor(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const siteUrl = Deno.env.get("SITE_URL") ?? "https://socialio.io";
  if (!supabaseUrl || !serviceRoleKey || !anonKey) return json({ error: "Edge Function is missing required env vars" }, 500);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Please sign in first." }, 401);
  const { data: caller, error: callerError } = await createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  }).auth.getUser();
  if (callerError || !caller.user) return json({ error: "Please sign in again." }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data: profile } = await admin
    .from("profiles").select("id, org_id, role, full_name, is_active").eq("id", caller.user.id).single();
  if (!profile || profile.is_active === false) return json({ error: "This account can't do that." }, 403);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  if (body.action === "delivered") {
    if (profile.role !== "admin" && profile.role !== "internal") return json({ error: "Staff only" }, 403);
    const requestId = clean(body.requestId, 64);
    const { data: request } = requestId
      ? await admin.from("requests").select("id, title, stage, created_by, org_id").eq("id", requestId).single()
      : { data: null };
    if (!request || request.title !== FREE_CHECKUP.title || !["review", "delivered"].includes(request.stage)) {
      return json({ error: "Not a delivered free check-up" }, 400);
    }
    const [{ data: client }, { data: org }] = await Promise.all([
      admin.auth.admin.getUserById(request.created_by),
      admin.from("organizations").select("name").eq("id", request.org_id).single(),
    ]);
    const to = client?.user?.email;
    if (!to) return json({ error: "Client has no email address" }, 400);
    const mail = checkupReadyEmail({
      siteUrl,
      name: (client.user?.user_metadata?.full_name as string | undefined) ?? null,
      business: org?.name ?? "your business",
      requestId: request.id,
    });
    const sent = await send(to, mail, `checkup-ready-${request.id}`);
    return sent ? json({ ok: true }) : json({ error: "Couldn't send the email" }, 502);
  }

  if (body.action !== "request") return json({ error: "Unknown action" }, 400);
  if (profile.role !== "client") return json({ error: "Only client accounts can ask for a check-up." }, 403);
  const business = clean(body.business, LIMITS.business);
  const listing = clean(body.listing, LIMITS.listing);
  const phone = body.phone ? clean(body.phone, LIMITS.phone) : null;
  if (!business) return json({ error: `Enter your business name (up to ${LIMITS.business} characters).` }, 400);
  if (!listing) return json({ error: "Enter your Google Maps link or business address." }, 400);
  if (body.phone && !phone) return json({ error: `Phone number is too long.` }, 400);

  // One per account.
  if (profile.org_id) {
    const { data: existing } = await admin
      .from("requests").select("id").eq("org_id", profile.org_id).eq("title", FREE_CHECKUP.title).limit(1).maybeSingle();
    if (existing) return json({ requestId: existing.id, existing: true });
  }

  let orgId: string;
  try {
    orgId = await ensureOrg(admin, profile.id, profile.org_id, business);
  } catch (err) {
    console.error("free-checkup workspace:", err);
    return json({ error: "Couldn't set up your dashboard. Please try again." }, 500);
  }

  const { data: request, error: insertError } = await admin
    .from("requests")
    .insert({
      org_id: orgId,
      created_by: profile.id,
      stage: "requested",
      title: FREE_CHECKUP.title,
      service_type: FREE_CHECKUP.serviceId,
      description: [`Business: ${business}`, `Google listing: ${listing}`, ...(phone ? [`Phone: ${phone}`] : [])].join("\n"),
    })
    .select("id")
    .single();
  if (insertError || !request) {
    console.error("free-checkup insert:", insertError);
    return json({ error: "Couldn't file your check-up. Please try again." }, 500);
  }

  const name = (profile.full_name as string | null) ?? null;
  const email = caller.user.email ?? "";
  const base = { siteUrl, name, business, requestId: request.id };
  await Promise.all([
    email ? send(email, checkupReceivedEmail(base), `checkup-received-${request.id}`) : Promise.resolve(false),
    send(Deno.env.get("TEAM_EMAIL") ?? SUPPORT, checkupTeamEmail({ ...base, email, listing, phone }), `checkup-team-${request.id}`),
  ]);
  return json({ requestId: request.id });
});
