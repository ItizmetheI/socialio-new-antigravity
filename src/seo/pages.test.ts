import { describe, expect, it } from "vitest";
import { PUBLIC_PATHS, headTags, pageMeta } from "./pages";
import { servicesData } from "../data/services";
import { HOME_FAQS, SERVICE_FAQS } from "../data/faqs";
import { llmsFull, llmsTxt } from "../../scripts/llmsText";

type Node = Record<string, unknown>;
const ofType = (path: string, type: string) => pageMeta(path).jsonLd.filter((d) => (d as Node)["@type"] === type) as Node[];

describe("page metadata", () => {
  it("covers every public page and every service page", () => {
    for (const p of ["/", "/services", "/pricing", "/about", "/contact", "/terms", "/privacy"]) expect(PUBLIC_PATHS).toContain(p);
    for (const s of servicesData) expect(PUBLIC_PATHS).toContain(`/service/${s.id}`);
  });

  it("gives every page a unique title and description of search-friendly length", () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const p of PUBLIC_PATHS) {
      const m = pageMeta(p);
      expect(m.title.length, `${p} title`).toBeLessThanOrEqual(65);
      expect(m.description.length, `${p} description`).toBeGreaterThanOrEqual(70);
      expect(m.description.length, `${p} description`).toBeLessThanOrEqual(160);
      titles.add(m.title);
      descriptions.add(m.description);
    }
    expect(titles.size).toBe(PUBLIC_PATHS.length);
    expect(descriptions.size).toBe(PUBLIC_PATHS.length);
  });

  it("uses trailing-slash canonicals and keeps old-site titles", () => {
    expect(pageMeta("/about").title).toBe("About Us | Socialio");
    expect(pageMeta("/about/").canonical).toBe("https://socialio.io/about/");
    expect(pageMeta("/").title).toBe("Productized Growth Marketing for Ambitious Brands");
  });

  it("keeps dashboards, checkout and unknown pages out of search", () => {
    for (const p of ["/app", "/app/account", "/ops/clients", "/checkout", "/set-password", "/nope"]) {
      expect(pageMeta(p).noindex).toBe(true);
    }
  });

  it("escapes text in the generated head", () => {
    const html = headTags("/compare");
    expect(html).toContain("<title>Compare Socialio vs. Agencies &amp; In-House | Socialio</title>");
    expect(html).toContain('content="index, follow, max-image-preview:large, max-snippet:-1"');
    expect(html).toContain('<script type="application/ld+json">');
  });
});

describe("structured data", () => {
  it("home has the organization, the website and the page's own FAQs", () => {
    expect(ofType("/", "Organization")[0].email).toBe("support@socialio.io");
    expect(ofType("/", "WebSite")).toHaveLength(1);
    const faq = ofType("/", "FAQPage")[0].mainEntity as Node[];
    expect(faq.map((q) => q.name)).toEqual(HOME_FAQS.map((f) => f.question));
  });

  it("each service page lists every tier at its real monthly price, plus FAQs and breadcrumbs", () => {
    for (const s of servicesData) {
      const path = `/service/${s.id}`;
      const service = ofType(path, "Service")[0];
      const offers = service.offers as Node[];
      expect(offers.map((o) => Number(o.price))).toEqual(s.sliderSteps.map((t) => t.price));
      expect(offers.every((o) => o.priceCurrency === "USD")).toBe(true);
      expect((ofType(path, "FAQPage")[0].mainEntity as Node[]).length).toBe(SERVICE_FAQS.length);
      expect((ofType(path, "BreadcrumbList")[0].itemListElement as Node[]).map((i) => i.name)).toEqual(["Home", "Services", s.title]);
    }
  });

  it("pricing carries the full catalogue", () => {
    const items = ofType("/pricing", "OfferCatalog")[0].itemListElement as Node[];
    expect(items.filter((i) => i["@type"] === "Service")).toHaveLength(servicesData.length);
  });
});

describe("AI assistant files", () => {
  it("llms.txt and llms-full.txt name every service and every price", () => {
    const short = llmsTxt();
    const full = llmsFull();
    for (const s of servicesData) {
      expect(short).toContain(s.title);
      for (const t of s.sliderSteps) {
        expect(short).toContain(`$${t.price.toLocaleString("en-US")}/month`);
        expect(full).toContain(`$${t.price.toLocaleString("en-US")}/month`);
      }
    }
    for (const f of HOME_FAQS) expect(full).toContain(f.question);
    expect(short).toContain("https://socialio.io/llms-full.txt");
  });
});
