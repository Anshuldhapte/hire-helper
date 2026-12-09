// The start page: two big doors, one for shops that want staff and one for people who want work.
import Link from "next/link";
import { Logo } from "./ui";

const DOORS = [
  {
    href: "/hire",
    tag: "For shop owners",
    title: "I want to hire",
    local: "मला कामगार हवा · मुझे स्टाफ चाहिए",
    steps: ["Describe the job in one line", "See the 3 best workers, with proof", "Invite them on WhatsApp for tomorrow"],
    cta: "Find workers",
    dark: true,
  },
  {
    href: "/work",
    tag: "For workers · free",
    title: "I want work",
    local: "मला काम हवे · मुझे काम चाहिए",
    steps: ["Answer a few easy questions", "Tell us what you can do and where you worked", "Shops message you on WhatsApp"],
    cta: "Find work",
    dark: false,
  },
];

export default function Start() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="ledger border-b-2 border-ink px-4 pb-7 pt-6">
        <div className="mx-auto max-w-[960px]">
          <div className="flex items-start justify-between gap-3">
            <Logo />
            <span className="mt-2 rounded-md border-2 border-go-700 bg-white px-2.5 py-1 text-center text-xs font-bold leading-snug text-go-700">
              एक रुपया फीस नहीं
              <br />
              No fee for workers
            </span>
          </div>
          {/* The big Devanagari headline is borrowed from the Hallmark design. */}
          <h1 className="mt-7 font-display text-[44px] leading-[1.1] text-ink [overflow-wrap:break-word] sm:text-[64px]">
            स्टाफ पक्का, काम पक्का
          </h1>
          <p className="mt-3 text-[22px] font-extrabold leading-tight tracking-tight text-ink sm:text-[26px]">
            Staff for Pune shops. <span className="text-brand-600">A shortlist of 3, not 40 random calls.</span>
          </p>
          <p className="mt-1 text-sm text-muted">Trusted staff. Confirmed jobs.</p>
        </div>
      </header>

      {/* One column on phones; the two choices side by side on wide screens (from Hallmark), always centred. */}
      <main className="mx-auto grid w-full max-w-[960px] grid-cols-1 items-start gap-5 px-4 py-7 md:grid-cols-2">
        <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted md:col-span-2">What do you want to do?</h2>
        {DOORS.map((d) => (
          <Link
            key={d.href}
            href={d.href}
            className={`rise-in lift group block rounded-2xl border-2 border-ink p-5 shadow-[5px_5px_0_var(--color-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-marigold-300 ${
              d.dark ? "bg-brand-700 text-white" : "bg-white text-ink"
            }`}
          >
            <p className={`text-xs font-bold uppercase tracking-[0.18em] ${d.dark ? "text-marigold-300" : "text-brand-600"}`}>{d.tag}</p>
            <h3 className="mt-1 text-[28px] font-extrabold leading-tight tracking-tight">{d.title}</h3>
            <p className={`text-base font-semibold ${d.dark ? "text-brand-100" : "text-muted"}`}>{d.local}</p>
            <ol className={`mt-4 flex flex-col border-t ${d.dark ? "border-white/25" : "border-line"}`}>
              {d.steps.map((step, i) => (
                <li
                  key={step}
                  className={`flex items-baseline gap-3 border-b py-2.5 text-base ${d.dark ? "border-white/25" : "border-line"}`}
                >
                  <span className={`w-6 shrink-0 font-display text-xl ${d.dark ? "text-marigold-300" : "text-stamp"}`}>{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            <span
              className={`mt-5 flex min-h-12 items-center justify-between rounded-xl border-2 px-5 text-base font-bold transition ${
                d.dark
                  ? "border-marigold-400 bg-marigold-400 text-ink group-hover:bg-marigold-300"
                  : "border-ink bg-ink text-white group-hover:bg-brand-700"
              }`}
            >
              {d.cta}
              <span aria-hidden className="transition-transform group-hover:translate-x-1">
                →
              </span>
            </span>
          </Link>
        ))}
        <Link
          href="/request"
          className="flex min-h-12 items-center justify-center rounded-xl border-2 border-dashed md:col-span-2 border-ink/40 px-4 text-center text-base font-semibold text-brand-700 underline decoration-2 underline-offset-4 hover:border-ink"
        >
          Need staff but prefer we contact you? Request workers →
        </Link>
      </main>

      <footer className="mt-auto border-t-2 border-ink bg-ink px-4 py-5 text-sm font-medium text-white">
        <ul className="mx-auto flex max-w-[960px] flex-col gap-1.5 sm:flex-row sm:gap-8">
          <li>· Pay only when a worker joins</li>
          <li>· Free replacement within 30 days</li>
          <li>· Workers never pay a fee</li>
        </ul>
      </footer>
    </div>
  );
}
