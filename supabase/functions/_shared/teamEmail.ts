// "Something new happened" email to the team, sent by notify-team. Pure
// builder (no I/O), unit-tested in src/lib/teamEmail.test.ts. Everything a
// visitor typed is escaped, and stripped of line breaks in the subject.
import { button, details, escapeHtml, layout, link, p } from "./emailLayout.js";

export type TeamEventKind = "lead" | "account" | "order" | "newsletter";
export interface TeamEvent {
  kind: TeamEventKind;
  record_id: string;
  happened_at: string;
  data: Record<string, string | number | null>;
}

const LABEL: Record<TeamEventKind, string> = {
  lead: "New enquiry",
  account: "New account",
  order: "New paid order",
  newsletter: "New newsletter sign-up",
};
const PATH: Record<TeamEventKind, string> = { lead: "/ops/leads", account: "/ops/admin", order: "/ops/clients", newsletter: "/ops/leads" };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" }) + " ET";
const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 80);

function fields({ kind, happened_at, data: d }: TeamEvent): [string, string][] {
  const rows: [string, string | number | null | undefined][] = [
    ["Name", d.name],
    ["Email", d.email],
    ["Company", d.company],
    ["Bought", d.items],
    ["Paid", kind === "order" ? money(Number(d.cents), String(d.currency ?? "usd")) : null],
    ["Interested in", d.service],
    ["Budget", d.budget],
    ["Message", d.message],
    ["When", when(happened_at)],
  ];
  return rows.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => [k, String(v)]);
}

const asHtml = ([label, value]: [string, string]): [string, string] => [
  label,
  label === "Email" ? link(`mailto:${encodeURIComponent(value)}`, escapeHtml(value)) : escapeHtml(value).replace(/\n/g, "<br>"),
];

export function teamEmail(siteUrl: string, events: TeamEvent[]): { subject: string; html: string; text: string; replyTo: string | null } {
  const [first] = events;
  const isSingle = events.length === 1;
  const who = oneLine(String(first.data.name || first.data.email || ""));
  const heading = isSingle ? LABEL[first.kind] : `${events.length} new things on Socialio`;
  const subject = isSingle ? `${LABEL[first.kind]}: ${who}` : `${heading}, including ${LABEL[first.kind].toLowerCase()}: ${who}`;
  // Replying goes straight to the customer, when there's just one.
  const replyTo = isSingle && first.data.email ? String(first.data.email) : null;
  const dashboard = siteUrl + (isSingle ? PATH[first.kind] : "/ops");

  const html = layout({
    siteUrl,
    preheader: escapeHtml(subject),
    heading,
    content:
      events
        .map((e) => (isSingle ? "" : p(`<strong style="color:#0b0b0d;">${LABEL[e.kind]}</strong>`)) + details(fields(e).map(asHtml)))
        .join("") +
      (replyTo ? p("Reply to this email to write straight to them.") : "") +
      button(dashboard, "Open in the dashboard"),
  });
  const text = [
    ...events.flatMap((e) => [LABEL[e.kind], ...fields(e).map(([k, v]) => `${k}: ${v}`), ""]),
    ...(replyTo ? ["Reply to this email to write straight to them."] : []),
    dashboard,
  ].join("\n");
  return { subject, html, text, replyTo };
}
