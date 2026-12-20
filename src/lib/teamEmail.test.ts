import { describe, expect, it } from "vitest";
import { teamEmail, type TeamEvent } from "../../supabase/functions/_shared/teamEmail.ts";

const SITE = "https://socialio.io";
const lead: TeamEvent = {
  kind: "lead",
  record_id: "1",
  happened_at: "2026-12-03T04:16:31Z",
  data: { name: "Sam Rivera", email: "sam@shop.com", company: null, service: "Social Media Posts", budget: "Under $500", message: "Line one\nLine two" },
};
const order: TeamEvent = {
  kind: "order",
  record_id: "2",
  happened_at: "2026-12-03T15:00:00Z",
  data: { name: "Ana", email: "ana@shop.com", org: "Ana's", items: "Google Business Profile (Monthly)", cents: 9900, currency: "usd" },
};

describe("teamEmail", () => {
  it("puts the whole enquiry in the email and replies to the customer", () => {
    const { subject, html, text, replyTo } = teamEmail(SITE, [lead]);
    expect(subject).toBe("New enquiry: Sam Rivera");
    expect(replyTo).toBe("sam@shop.com");
    expect(html).toContain("Line one<br>Line two");
    expect(html).toContain("https://socialio.io/ops/leads");
    expect(text).toContain("Budget: Under $500");
    expect(text).toContain("Dec 2, 2026, 11:16 PM ET");
    expect(text).not.toContain("Company");
  });

  it("states what was bought and paid", () => {
    const { subject, text } = teamEmail(SITE, [order]);
    expect(subject).toBe("New paid order: Ana");
    expect(text).toContain("Bought: Google Business Profile (Monthly)");
    expect(text).toContain("Paid: $99.00");
  });

  it("combines several events and then replies to no one in particular", () => {
    const { subject, text, replyTo } = teamEmail(SITE, [lead, order]);
    expect(subject).toBe("2 new things on Socialio, including new enquiry: Sam Rivera");
    expect(replyTo).toBeNull();
    expect(text).toContain("sam@shop.com");
    expect(text).toContain("ana@shop.com");
  });

  it("escapes what visitors type and keeps the subject on one line", () => {
    const evil = "<img src=x onerror=alert(1)>";
    const { subject, html } = teamEmail(SITE, [{ ...lead, data: { ...lead.data, name: "A\r\nBcc: x@y.z", company: evil, message: evil, email: `"${evil}"@x.com` } }]);
    expect(html).not.toContain("<img src=x");
    expect(subject).not.toMatch(/[\r\n]/);
  });
});
