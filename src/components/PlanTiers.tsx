// Every tier and its price as plain text. The slider on screen shows one
// tier at a time, so screen readers and crawlers (AI assistants, search)
// would otherwise only ever learn the cheapest one.
export default function PlanTiers({ title, steps }: { title: string; steps: { label: string; price: number }[] }) {
  return (
    <ul className="sr-only" aria-label={`${title} plans`}>
      {steps.map((s) => (
        <li key={s.label}>{`${title}, ${s.label}: $${s.price.toLocaleString("en-US")} per month`}</li>
      ))}
    </ul>
  );
}
