// Search and share metadata for every public page: one source of truth used
// twice. The build (vite.config.ts, seoPages plugin) writes it into a real
// HTML file per page, so Google, link previews and AI crawlers see it without
// running JavaScript; usePageMeta keeps it right while people navigate.
//
// Canonical URLs (trailing slash), most titles, and the private-page noindex
// carry over from the previous Astro site (socialio-T1), so existing rankings
// keep pointing at the same pages. Structured data is built from the same
// data the pages render (services.ts, faqs.ts), so prices and answers in
// search results and AI answers can't drift from what visitors see.
import { servicesData, addOnsData } from "../data/services";
import { HOME_FAQS, SERVICE_FAQS, type Faq } from "../data/faqs";

export const SITE_URL = "https://socialio.io";
export const SITE_NAME = "Socialio";
export const OG_IMAGE = `${SITE_URL}/og-image.png`;
export const SUPPORT_EMAIL = "support@socialio.io";

type PageType = "WebPage" | "AboutPage" | "ContactPage" | "CollectionPage";
interface PageInfo {
  title: string;
  description: string;
  type?: PageType;
}

const fromPrice = (steps: { price: number }[]) => Math.min(...steps.map((s) => s.price));
const lowestPlan = fromPrice(servicesData.flatMap((s) => s.sliderSteps));

const PAGES: Record<string, PageInfo> = {
  "/": {
    title: "Productized Growth Marketing for Ambitious Brands",
    description: `Social media posts, short-form video, UGC and SEO content as fixed-price monthly plans. No retainers, no contracts. Plans from $${lowestPlan}/month.`,
  },
  "/services": { title: "Services", type: "CollectionPage", description: "Productized social media posts, short-form video, UGC, SEO blog content, backlinks and Instagram growth, priced simply and delivered fast." },
  "/pricing": { title: "Pricing", type: "CollectionPage", description: "Simple, transparent monthly pricing for social media posts, short-form video, UGC, blogs and SEO. No long-term contracts, cancel anytime." },
  "/case-studies": { title: "Case Studies", type: "CollectionPage", description: "Real results from real clients: how Socialio's content systems drove measurable growth across SaaS, e-commerce and more." },
  "/about": { title: "About Us", type: "AboutPage", description: "Socialio productizes the marketing agency model. Meet the team behind the fast, fixed-price content engine for ambitious brands." },
  "/contact": { title: "Contact Us", type: "ContactPage", description: "Talk to Socialio about your content. Tell us about your brand and we'll show you the plan we'd put together." },
  "/blog": { title: "The Growth Log — Blog", type: "CollectionPage", description: "Tactical teardowns, frameworks and practical essays on growing a brand with content and social media." },
  "/compare": { title: "Compare Socialio vs. Agencies & In-House", description: "See how Socialio's productized model stacks up against traditional marketing agencies and building an in-house team." },
  "/examples": { title: "Our Work Gallery", type: "CollectionPage", description: "Browse real examples of social posts, short-form videos, UGC and blog content Socialio has produced for clients." },
  "/reviews": { title: "Client Reviews", type: "CollectionPage", description: "Read what companies say about scaling their content and social media with Socialio." },
  "/industries": { title: "Industries We Serve", description: "How Socialio creates content for SaaS, e-commerce, health and wellness, real estate, travel and professional services brands." },
  "/privacy": { title: "Privacy Policy", description: "Socialio's privacy policy: what we collect, how we use it, how we protect it and the choices you have." },
  "/terms": { title: "Terms of Service", description: "Socialio's terms of service: the agreement covering monthly plans, billing, cancellation, refunds and use of the website." },
};
for (const s of servicesData) {
  PAGES[`/service/${s.id}`] = {
    title: `${s.title} — from $${fromPrice(s.sliderSteps)}/mo`,
    description: `${s.description} From $${fromPrice(s.sliderSteps)}/month, month-to-month, no contract.`,
  };
}

// Every page that should be in search, in sitemap order.
export const PUBLIC_PATHS = Object.keys(PAGES);

// Dashboards, sign-in and checkout aren't in PAGES, so they get noindex; the
// host also sends X-Robots-Tag: noindex for them (public/_headers).

export interface PageMeta {
  title: string; // the full <title>
  description: string;
  canonical: string;
  noindex: boolean;
  jsonLd: object[];
}

const normalize = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);
export const canonicalFor = (path: string) => (path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}/`);

const ORG_ID = `${SITE_URL}/#organization`;
const SITE_ID = `${SITE_URL}/#website`;

const organization = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": ORG_ID,
  name: SITE_NAME,
  legalName: "KB Tech Inc.",
  url: SITE_URL,
  logo: `${SITE_URL}/icon-512.png`,
  description: "Productized content and social media marketing: fixed-price monthly plans for social posts, short-form video, UGC, SEO blogs and backlinks.",
  email: SUPPORT_EMAIL,
  address: { "@type": "PostalAddress", addressLocality: "Bensalem", addressRegion: "PA", addressCountry: "US" },
  areaServed: "US",
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: SUPPORT_EMAIL, availableLanguage: "English" },
  sameAs: ["https://www.facebook.com/share/17oA4Peihv/?mibextid=wwXIfr", "https://www.instagram.com/getsocialio"],
};

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": SITE_ID,
  name: SITE_NAME,
  url: SITE_URL,
  publisher: { "@id": ORG_ID },
  inLanguage: "en-US",
};

const faqPage = (faqs: Faq[], url: string) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  url,
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
});

const monthlyOffer = (name: string, price: number, url: string) => ({
  "@type": "Offer",
  name,
  price: String(price),
  priceCurrency: "USD",
  url,
  availability: "https://schema.org/InStock",
  priceSpecification: {
    "@type": "UnitPriceSpecification",
    price: String(price),
    priceCurrency: "USD",
    referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" },
  },
});

const serviceNode = (s: (typeof servicesData)[number]) => {
  const url = canonicalFor(`/service/${s.id}`);
  return {
    "@type": "Service",
    "@id": `${url}#service`,
    name: s.title,
    serviceType: s.category,
    description: s.longDescription,
    url,
    provider: { "@id": ORG_ID },
    areaServed: "US",
    offers: s.sliderSteps.map((t) => monthlyOffer(`${s.title}, ${t.label} per month`, t.price, url)),
  };
};

const breadcrumbs = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: canonicalFor(it.path) })),
});

export function pageMeta(rawPath: string): PageMeta {
  const path = normalize(rawPath);
  const info = PAGES[path];
  // Private pages and anything unknown stay out of search.
  if (!info) {
    return { title: SITE_NAME, description: PAGES["/"].description, canonical: canonicalFor("/"), noindex: true, jsonLd: [] };
  }
  const isHome = path === "/";
  const title = isHome ? info.title : `${info.title} | ${SITE_NAME}`;
  const canonical = canonicalFor(path);
  const service = servicesData.find((s) => path === `/service/${s.id}`);
  const jsonLd: object[] = [];

  if (isHome) jsonLd.push(organization, website);
  jsonLd.push({
    "@context": "https://schema.org",
    "@type": info.type ?? "WebPage",
    "@id": `${canonical}#webpage`,
    name: info.title,
    description: info.description,
    url: canonical,
    inLanguage: "en-US",
    isPartOf: { "@id": SITE_ID, "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
    about: { "@id": ORG_ID },
    ...(service ? { mainEntity: { "@id": `${canonical}#service` } } : {}),
  });

  if (isHome) jsonLd.push(faqPage(HOME_FAQS, canonical));

  if (service) {
    jsonLd.push({ "@context": "https://schema.org", ...serviceNode(service) });
    jsonLd.push(faqPage(SERVICE_FAQS, canonical));
    jsonLd.push(breadcrumbs([{ name: "Home", path: "/" }, { name: "Services", path: "/services" }, { name: service.title, path }]));
  } else if (!isHome) {
    jsonLd.push(breadcrumbs([{ name: "Home", path: "/" }, { name: info.title, path }]));
  }

  if (path === "/pricing") {
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "OfferCatalog",
      name: "Socialio plans and add-ons",
      url: canonical,
      itemListElement: [
        ...servicesData.map(serviceNode),
        ...addOnsData.map((a) => ({
          "@type": "Offer",
          name: `${a.title} (one-time add-on)`,
          description: a.description,
          price: String(a.price),
          priceCurrency: "USD",
          url: canonicalFor("/pricing"),
        })),
      ],
    });
  }
  return { title, description: info.description, canonical, noindex: false, jsonLd };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// The <head> tags for a page, as HTML. Used by the build.
export function headTags(path: string): string {
  const m = pageMeta(path);
  const imageAlt = `${SITE_NAME} — ${m.title.replace(` | ${SITE_NAME}`, "")}`;
  return [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    `<meta name="robots" content="${m.noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large, max-snippet:-1"}" />`,
    `<link rel="canonical" href="${m.canonical}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:url" content="${m.canonical}" />`,
    `<meta property="og:image" content="${OG_IMAGE}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.description)}" />`,
    `<meta name="twitter:image" content="${OG_IMAGE}" />`,
    ...m.jsonLd.map((d) => `<script type="application/ld+json">${JSON.stringify(d).replace(/</g, "\\u003c")}</script>`),
  ].join("\n    ");
}
