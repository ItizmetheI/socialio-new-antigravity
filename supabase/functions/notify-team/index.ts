// Deno Edge Function: emails the team about new enquiries, accounts, paid
// orders and newsletter sign-ups. Called by pg_cron when something is waiting
// (schema_team_notifications.sql).
//
// No auth on purpose: it takes no input and returns only a count. Whoever
// calls it, all it can do is send the team what's already due to them, once.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPPORT } from "../_shared/emailLayout.js";
import { teamEmail, type TeamEvent } from "../_shared/teamEmail.ts";

async function keyFor(events: TeamEvent[]): Promise<string> {
  const ids = new TextEncoder().encode(events.map((e) => `${e.kind}:${e.record_id}`).join());
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", ids));
  return `team-${[...hash.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

Deno.serve(async (req: Request) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!supabaseUrl || !serviceRoleKey || !resendKey) {
    console.error("notify-team: missing required env vars");
    return json({ error: "Not configured" }, 500);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data, error } = await admin.rpc("claim_team_notifications");
  if (error) {
    console.error("notify-team claim:", error.message);
    return json({ error: "Couldn't read what's new" }, 500);
  }
  const events = (data ?? []) as TeamEvent[];
  if (events.length === 0) return json({ sent: 0 });

  try {
    const { replyTo, ...mail } = teamEmail(Deno.env.get("SITE_URL") ?? "https://socialio.io", events);
    const res = await fetch(Deno.env.get("RESEND_API_URL") ?? "https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": await keyFor(events) },
      body: JSON.stringify({
        from: "Socialio <noreply@socialio.io>",
        to: [Deno.env.get("TEAM_EMAIL") ?? SUPPORT],
        ...(replyTo ? { reply_to: replyTo } : {}),
        ...mail,
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return json({ sent: events.length });
  } catch (err) {
    console.error("notify-team send:", err instanceof Error ? err.message : err);
    // Un-claim, so the next run tries again.
    for (const e of events) {
      const { error: releaseError } = await admin.from("team_notifications").delete().eq("kind", e.kind).eq("record_id", e.record_id);
      if (releaseError) console.error(`notify-team release ${e.kind} ${e.record_id}:`, releaseError.message);
    }
    return json({ error: "Couldn't send the email" }, 502);
  }
});
