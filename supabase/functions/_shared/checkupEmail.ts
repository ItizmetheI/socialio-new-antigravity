// Emails for the free Google profile check-up, sent by the free-checkup
// function. Pure builders (no I/O) so wording and escaping are unit-tested
// (src/lib/checkupEmail.test.ts). Everything a visitor typed is escaped.
import { button, details, escapeHtml, layout, p, small } from "./emailLayout.js";

type Email = { subject: string; html: string; text: string };

export interface CheckupInput {
  siteUrl: string;
  name: string | null;
  business: string;
  requestId: string;
}

export interface CheckupTeamInput extends CheckupInput {
  email: string;
  listing: string;
  phone: string | null;
}

export const CHECKUP_TURNAROUND = "within 3 business days";

const greeting = (name: string | null) => {
  const first = name?.trim().split(/\s+/)[0];
  return first ? `Hi ${first},` : "Hi there,";
};
const itemLink = (siteUrl: string, requestId: string) => `${siteUrl}/app?item=${requestId}`;

// To the visitor, right after they ask for it.
export function checkupReceivedEmail(o: CheckupInput): Email {
  const subject = `We're on your free Google profile check-up`;
  const link = itemLink(o.siteUrl, o.requestId);
  const html = layout({
    siteUrl: o.siteUrl,
    preheader: `We've started going through ${escapeHtml(o.business)}'s Google listing.`,
    heading: "Your check-up is in",
    content:
      p(escapeHtml(greeting(o.name))) +
      p(`Thanks for asking. We've started going through the Google listing for <strong style="color:#0b0b0d;">${escapeHtml(o.business)}</strong>.`) +
      details([
        ["What you'll get", "A short report on what's missing or holding your listing back: photos, reviews, hours, categories, services"],
        ["When", `${CHECKUP_TURNAROUND}. We'll email you when it's ready`],
        ["Cost", "Free. No card, no obligation"],
      ]) +
      p("You can follow it and message us from your dashboard.") +
      button(link, "Open your dashboard") +
      small("Questions? Just reply to this email."),
  });
  const text = [
    greeting(o.name),
    "",
    `Thanks for asking. We've started going through the Google listing for ${o.business}.`,
    "",
    "What you'll get: a short report on what's missing or holding your listing back.",
    `When: ${CHECKUP_TURNAROUND}. We'll email you when it's ready.`,
    "Cost: free. No card, no obligation.",
    "",
    `Follow it in your dashboard: ${link}`,
    "",
    "Questions? Just reply to this email.",
  ].join("\n");
  return { subject, html, text };
}

// To the visitor, when staff mark the check-up delivered.
export function checkupReadyEmail(o: CheckupInput): Email {
  const subject = `Your Google profile check-up is ready`;
  const link = itemLink(o.siteUrl, o.requestId);
  const plan = `${o.siteUrl}/service/google-business-profile`;
  const html = layout({
    siteUrl: o.siteUrl,
    preheader: `See what we found on ${escapeHtml(o.business)}'s Google listing.`,
    heading: "Your check-up is ready",
    content:
      p(escapeHtml(greeting(o.name))) +
      p(`We've finished going through the Google listing for <strong style="color:#0b0b0d;">${escapeHtml(o.business)}</strong>. Your report is in your dashboard.`) +
      button(link, "See your check-up") +
      small(`Want us to fix it for you? Our Google Business Profile plan covers it all for $99/month: <a href="${plan}" style="color:#0b0b0d;">see what's included</a>.`),
  });
  const text = [
    greeting(o.name),
    "",
    `We've finished going through the Google listing for ${o.business}. Your report is in your dashboard:`,
    link,
    "",
    `Want us to fix it for you? Google Business Profile plan, $99/month: ${plan}`,
  ].join("\n");
  return { subject, html, text };
}

// To the team, so nobody has to watch the dashboard for new check-ups.
export function checkupTeamEmail(o: CheckupTeamInput): Email {
  const subject = `New free check-up: ${o.business}`;
  const ops = `${o.siteUrl}/ops/requests/${o.requestId}`;
  const rows: [string, string][] = [
    ["Business", escapeHtml(o.business)],
    ["Google listing", escapeHtml(o.listing)],
    ["Contact", `${escapeHtml(o.name ?? "")} ${escapeHtml(o.email)}`.trim()],
  ];
  if (o.phone) rows.push(["Phone", escapeHtml(o.phone)]);
  rows.push(["Promised", CHECKUP_TURNAROUND]);
  const html = layout({
    siteUrl: o.siteUrl,
    preheader: `${escapeHtml(o.business)} asked for a free Google profile check-up.`,
    heading: "New free check-up",
    content: details(rows) + button(ops, "Open in ops") + small("Attach the report to the request and move it to Review. The client gets a \"your check-up is ready\" email automatically."),
  });
  const text = [
    `Business: ${o.business}`,
    `Google listing: ${o.listing}`,
    `Contact: ${o.name ?? ""} ${o.email}`.trim(),
    ...(o.phone ? [`Phone: ${o.phone}`] : []),
    `Promised: ${CHECKUP_TURNAROUND}`,
    "",
    ops,
  ].join("\n");
  return { subject, html, text };
}
