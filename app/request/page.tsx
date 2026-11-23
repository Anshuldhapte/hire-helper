"use client";
// "Request workers": a business tells Kaam Pakka what staff it needs. The form is sent as JSON
// to a Supabase function, which saves it and emails a confirmation. No keys live here.
import Link from "next/link";
import { useState } from "react";
import { Card, Logo, Notice, Spinner, primaryButton, type Message } from "../ui";

// The Supabase function that receives the form. Paste its URL here.
const CONTACT_ENDPOINT = "https://wkdnktmzbfciwoijkgvs.supabase.co/functions/v1/contact";

const BUSINESS_TYPES = ["Kirana or grocery", "Petrol pump", "Shop or showroom", "Other"];
const NEEDS = ["Permanent worker", "Shift or temporary worker", "Just a question"];

const EMPTY = {
  name: "",
  email: "",
  phone: "",
  business_name: "",
  business_type: "",
  city: "",
  need: "",
  message: "",
  website: "", // honeypot: hidden from people, so only bots fill it
};
type Form = typeof EMPTY;

const inputClass =
  "mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100";

// Same checks the browser would do, but with messages in our own words.
function problem(form: Form): string | null {
  if (!form.name.trim()) return "Please enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return "Please enter a valid email address.";
  if (form.phone.trim() && form.phone.replace(/\D/g, "").length < 10) return "Please enter a 10-digit phone number, or leave it empty.";
  if (!form.business_name.trim()) return "Please enter your business name.";
  if (!form.business_type) return "Please choose your type of business.";
  if (!form.city.trim()) return "Please enter your city.";
  if (!form.need) return "Please choose what you need.";
  if (!form.message.trim()) return "Please write a short message.";
  return null;
}

export default function RequestWorkersPage() {
  const [form, setForm] = useState<Form>(EMPTY);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [sent, setSent] = useState(false);
  const set = (key: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit() {
    setSent(false);
    const issue = problem(form);
    if (issue) return setMessage({ tone: "yellow", text: issue });
    if (!CONTACT_ENDPOINT.startsWith("https://")) {
      return setMessage({ tone: "red", text: "The form isn't connected yet. Please try again later." });
    }

    setSending(true);
    setMessage(null);
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]));
    try {
      const res = await fetch(CONTACT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && data?.ok === true) {
        setForm(EMPTY);
        setSent(true);
      } else {
        setMessage({ tone: "red", text: data?.error || "Something went wrong. Please try again." });
      }
    } catch {
      setMessage({ tone: "red", text: "Couldn't send. Check your internet and try again." });
    }
    setSending(false);
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-brand-100 bg-white/70 px-4 pb-5 pt-6">
        <div className="mx-auto max-w-[480px]">
          <Link href="/" aria-label="Kaam Pakka home">
            <Logo />
          </Link>
          <h1 className="mt-4 text-2xl font-bold">Request workers</h1>
          <p className="text-base text-muted">Tell us what staff you need. We&apos;ll reply by email.</p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-4 py-5">
        <Card>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <label className="text-base font-semibold">
              Your name
              <input className={inputClass} value={form.name} onChange={set("name")} autoComplete="name" />
            </label>
            <label className="text-base font-semibold">
              Email
              <input type="email" className={inputClass} value={form.email} onChange={set("email")} autoComplete="email" />
            </label>
            <label className="text-base font-semibold">
              Phone <span className="font-normal text-muted">(optional)</span>
              <input type="tel" inputMode="tel" className={inputClass} value={form.phone} onChange={set("phone")} autoComplete="tel" />
            </label>
            <label className="text-base font-semibold">
              Business name
              <input className={inputClass} value={form.business_name} onChange={set("business_name")} autoComplete="organization" />
            </label>
            <label className="text-base font-semibold">
              Type of business
              <select className={inputClass} value={form.business_type} onChange={set("business_type")}>
                <option value="" disabled>
                  Choose one
                </option>
                {BUSINESS_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-base font-semibold">
              City
              <input className={inputClass} value={form.city} onChange={set("city")} placeholder="e.g. Pune" autoComplete="address-level2" />
            </label>
            <label className="text-base font-semibold">
              What do you need?
              <select className={inputClass} value={form.need} onChange={set("need")}>
                <option value="" disabled>
                  Choose one
                </option>
                {NEEDS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-base font-semibold">
              Message
              <textarea
                rows={4}
                className={`${inputClass} py-2`}
                value={form.message}
                onChange={set("message")}
                placeholder="e.g. Need 2 counter staff from next week, ₹13,000 a month, 10 am to 8 pm."
              />
            </label>

            {/* Honeypot: off-screen and skipped by keyboard and screen readers, so only bots fill it. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label>
                Website
                <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
              </label>
            </div>

            <div aria-live="polite">
              <Notice message={message} />
              {sent && (
                <p className="rise-in rounded-xl border border-go-100 bg-go-50 px-4 py-3 text-base font-semibold text-go-700">
                  Request sent. Check your inbox for a confirmation.
                </p>
              )}
            </div>
            <button type="submit" disabled={sending} className={`${primaryButton} w-full`}>
              {sending && <Spinner />}
              {sending ? "Sending…" : "Send request"}
            </button>
          </form>
        </Card>
      </main>
    </div>
  );
}
