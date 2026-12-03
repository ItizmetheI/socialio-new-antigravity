import { describe, expect, it } from "vitest";
import { checkupReadyEmail, checkupReceivedEmail, checkupTeamEmail } from "../../supabase/functions/_shared/checkupEmail.ts";

const base = { siteUrl: "https://socialio.io", name: "Sam Rivera", business: "Corner Barbershop", requestId: "req-1" };

describe("free check-up emails", () => {
  it("confirms the request, promises a turnaround and links to the item in the dashboard", () => {
    const { subject, html, text } = checkupReceivedEmail(base);
    expect(subject).toBe("We're on your free Google profile check-up");
    expect(html).toContain("Hi Sam,");
    expect(html).toContain("Corner Barbershop");
    expect(html).toContain("within 3 business days");
    expect(html).toContain('href="https://socialio.io/app?item=req-1"');
    expect(text).toContain("https://socialio.io/app?item=req-1");
  });

  it("tells the client it's ready and offers the plan", () => {
    const { subject, html } = checkupReadyEmail(base);
    expect(subject).toBe("Your Google profile check-up is ready");
    expect(html).toContain("https://socialio.io/service/google-business-profile");
  });

  it("gives the team the listing details and an ops link", () => {
    const { subject, html } = checkupTeamEmail({ ...base, email: "sam@shop.com", listing: "12 Main St", phone: "215" });
    expect(subject).toBe("New free check-up: Corner Barbershop");
    expect(html).toContain("12 Main St");
    expect(html).toContain("https://socialio.io/ops/requests/req-1");
  });

  it("escapes everything a visitor typed", () => {
    const evil = "<img src=x onerror=alert(1)>";
    for (const { html } of [
      checkupReceivedEmail({ ...base, business: evil, name: evil }),
      checkupTeamEmail({ ...base, business: evil, email: evil, listing: evil, phone: evil }),
      checkupReadyEmail({ ...base, business: evil }),
    ]) {
      expect(html).not.toContain("<img src=x");
    }
  });
});
