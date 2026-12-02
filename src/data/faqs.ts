// FAQ copy, shared by the pages that show it and by the structured data
// (FAQPage) that search engines and AI assistants read (src/seo/pages.ts).
export type Faq = { question: string; answer: string };

export const HOME_FAQS: Faq[] = [
  { question: "How fast will I receive my content?", answer: "Most orders are delivered within 3 to 5 business days. Short-form video and UGC orders may take slightly longer depending on creator availability, but we always communicate timelines upfront." },
  { question: "Do I need to sign a long-term contract?", answer: "No. All plans are month-to-month. You can pause or cancel anytime with no penalties and no awkward conversations." },
  { question: "What do you need from me to get started?", answer: "After subscribing, you'll fill out a short onboarding questionnaire covering your brand voice, target audience, and content preferences. That's it — we handle the rest." },
  { question: "Can I request revisions?", answer: "Yes. Anything that doesn't match the brief you approved, we fix, with no limit on rounds. A new idea or a changed brief counts as a new request." },
  { question: "Do you manage my social media accounts?", answer: "Social Media Posts plans include scheduled posting — we can post for you once you grant access, or hand over ready-to-post files. Every other service is delivered as finished files to your dashboard." },
  { question: "How does the money-back guarantee work?", answer: "On your first order, if you're not satisfied with your first batch of content, tell us within 14 days of delivery and we'll refund that first payment in full. No hoops." },
  { question: "Can I buy multiple services at once?", answer: "Absolutely. Many clients stack services — for example, Social Media Posts paired with Short-Form Videos. Add multiple items to your cart and check out in one go." },
  { question: "What industries do you work with?", answer: "We've produced content for e-commerce brands, SaaS companies, local businesses, health and wellness brands, creators, and agencies. If you sell something, we can create content for it." }
];

export const SERVICE_FAQS: Faq[] = [
  { question: "How quickly will I receive my first delivery?", answer: "Within 3 to 5 business days of completing your onboarding brief." },
  { question: "How many revisions do I get?", answer: "Unlimited revisions on anything that doesn't match the brief you approved. A brand-new idea or a changed brief counts as a new request." },
  { question: "Can I upgrade or downgrade my volume?", answer: "Yes. You can change your tier at the start of any new billing cycle." },
  { question: "Is there a contract?", answer: "No contracts. Cancel or pause anytime." },
];
