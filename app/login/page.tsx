"use client";
// Log in with a mobile number and a 6-digit code. SMS isn't connected yet, so the code is shown
// on screen in a "Demo" box; swapping in a real SMS provider only changes `sendCode`.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhoneSchema } from "@/lib/account";
import { findPhone } from "@/lib/applicants";
import { logIn, logOut, useAccount } from "../accountStore";
import { Card, Logo, Notice, primaryButton, secondaryButton, type Message } from "../ui";

const MAX_TRIES = 5;

function newCode() {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(100000 + (n[0] % 900000));
}

// Where to go after logging in: back to the page that sent them here, if any.
function nextPage(hasShop: boolean) {
  const next = new URLSearchParams(window.location.search).get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return hasShop ? "/hire" : "/account";
}

export default function LoginPage() {
  const router = useRouter();
  const account = useAccount();
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState(""); // set once a code has been sent
  const [code, setCode] = useState(""); // the code we "sent"
  const [typed, setTyped] = useState("");
  const [tries, setTries] = useState(0);
  const [message, setMessage] = useState<Message>(null);

  function sendCode() {
    const cleaned = findPhone(phoneInput) ?? phoneInput.replace(/\D/g, "");
    if (!PhoneSchema.safeParse(cleaned).success) {
      setMessage({ tone: "yellow", text: "Please enter a 10-digit mobile number, e.g. 98765 43210." });
      return;
    }
    setPhone(cleaned);
    setCode(newCode());
    setTyped("");
    setTries(0);
    setMessage(null);
  }

  function checkCode() {
    if (typed.trim() !== code) {
      const left = MAX_TRIES - tries - 1;
      setTries(tries + 1);
      if (left <= 0) {
        setPhone("");
        setMessage({ tone: "red", text: "Too many wrong codes. Please ask for a new code." });
      } else {
        setMessage({ tone: "yellow", text: `That code is wrong. ${left} ${left === 1 ? "try" : "tries"} left.` });
      }
      return;
    }
    const loggedIn = logIn(phone);
    if (!loggedIn) {
      setMessage({ tone: "red", text: "This browser is blocking storage (private mode?). Please use a normal window." });
      return;
    }
    // Next.js keeps this page's state, so clear the used code before leaving.
    setPhone("");
    setCode("");
    setTyped("");
    router.push(nextPage(!!loggedIn.shop)); // a returning owner goes straight to hiring
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-brand-100 bg-white/70 px-4 pb-5 pt-6">
        <div className="mx-auto max-w-[480px]">
          <Link href="/" aria-label="Kaam Pakka home">
            <Logo />
          </Link>
          <h1 className="mt-4 text-2xl font-bold">Log in to hire</h1>
          <p className="text-base text-muted">For shop owners. Workers don&apos;t need to log in.</p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-4 py-5">
        {account !== "loading" && account && (
          <Card>
            <p className="text-base">
              You&apos;re logged in as <b>+91 {account.phone}</b>.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link href={account.shop ? "/hire" : "/account"} className={primaryButton}>
                Continue
              </Link>
              <button type="button" onClick={() => logOut()} className={secondaryButton}>
                Log out
              </button>
            </div>
          </Card>
        )}

        {account !== "loading" && !account && (
          <Card>
            {!phone ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendCode();
                }}
              >
                <label htmlFor="phone" className="text-base font-bold">
                  Your mobile number
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <span className="rounded-xl bg-slate-100 px-3 py-3 text-base font-semibold">+91</span>
                  <input
                    id="phone"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="98765 43210"
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-3 text-lg focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
                  />
                </div>
                <button type="submit" className={`${primaryButton} mt-4 w-full`}>
                  Send code
                </button>
              </form>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  checkCode();
                }}
              >
                <p className="text-base">
                  Code sent to <b>+91 {phone}</b>.{" "}
                  <button type="button" onClick={() => setPhone("")} className="font-semibold text-brand-700 underline">
                    Change
                  </button>
                </p>
                <div className="mt-3 rounded-2xl bg-marigold-400/20 p-3 ring-1 ring-marigold-400">
                  <p className="text-sm font-bold uppercase tracking-wide">Demo mode · SMS not connected</p>
                  <p className="mt-1 text-base">
                    In the real app this code arrives by SMS. Your code: <b className="text-xl tracking-[0.2em]">{code}</b>
                  </p>
                </div>
                <label htmlFor="code" className="mt-4 block text-base font-bold">
                  Enter the 6-digit code
                </label>
                <input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))}
                  className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 text-center text-2xl tracking-[0.4em] focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
                />
                <button type="submit" disabled={typed.length !== 6} className={`${primaryButton} mt-4 w-full`}>
                  Log in
                </button>
                <button type="button" onClick={sendCode} className={`${secondaryButton} mt-2 w-full`}>
                  Send a new code
                </button>
              </form>
            )}
            <div aria-live="polite" className="mt-3">
              <Notice message={message} />
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
