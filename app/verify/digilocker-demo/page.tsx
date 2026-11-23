"use client";
// Stands in for the real DigiLocker page until IDfy's DigiLocker keys are added, so the whole
// flow can be shown. It's clearly marked as a demo and never asks for a real Aadhaar number.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { namesMatch } from "@/lib/account";
import { updateAccount, useAccount } from "../../accountStore";
import { Card, primaryButton, secondaryButton } from "../../ui";

function randomLast4() {
  const n = new Uint16Array(1);
  crypto.getRandomValues(n);
  return String(n[0] % 10000).padStart(4, "0");
}

export default function DigilockerDemo() {
  const account = useAccount();
  if (account === "loading") return null;
  if (!account?.shop) {
    return (
      <main className="mx-auto w-full max-w-[480px] px-4 py-8">
        <Card>
          <p className="text-base">Add your shop details first.</p>
          <Link href="/account" className={`${primaryButton} mt-4 w-full`}>
            Go to your shop
          </Link>
        </Card>
      </main>
    );
  }
  return <Consent ownerName={account.shop.ownerName} />;
}

function Consent({ ownerName }: { ownerName: string }) {
  const router = useRouter();
  const [nameOnAadhaar, setNameOnAadhaar] = useState(ownerName.toUpperCase());
  const [last4] = useState(randomLast4);

  function allow() {
    updateAccount((a) => ({
      ...a,
      aadhaarCheck: {
        nameOnAadhaar: nameOnAadhaar.trim(),
        last4,
        nameMatches: namesMatch(ownerName, nameOnAadhaar),
        by: "demo",
        checkedAt: new Date().toISOString(),
      },
    }));
    router.push("/account");
  }

  return (
    <div className="flex flex-1 flex-col bg-slate-100">
      <p className="bg-marigold-400 px-4 py-2 text-center text-sm font-bold text-ink">
        DEMO · This is not the real DigiLocker. IDfy isn&apos;t connected yet.
      </p>
      <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 py-6">
        <div className="text-center">
          <p className="text-2xl font-bold text-[#2b3a8c]">DigiLocker (demo)</p>
          <p className="text-sm text-slate-600">In the real app, you would sign in here with your Aadhaar-linked mobile OTP.</p>
        </div>
        <Card>
          <h1 className="text-lg font-bold">Kaam Pakka wants to see:</h1>
          <ul className="mt-2 list-disc pl-5 text-base">
            <li>Your name as on Aadhaar</li>
            <li>The last 4 digits of your Aadhaar number</li>
          </ul>
          <p className="mt-2 text-sm text-slate-600">It will not see or keep your Aadhaar card, address or photo.</p>

          <label className="mt-4 block text-base font-semibold">
            Name on Aadhaar (demo: change it to see a mismatch)
            <input
              value={nameOnAadhaar}
              onChange={(e) => setNameOnAadhaar(e.target.value)}
              className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base"
            />
          </label>
          <p className="mt-2 text-base">
            Aadhaar: <b>XXXX XXXX {last4}</b>
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => router.push("/account")} className={secondaryButton}>
              Deny
            </button>
            <button type="button" onClick={allow} disabled={nameOnAadhaar.trim().length < 2} className={primaryButton}>
              Allow
            </button>
          </div>
        </Card>
      </main>
    </div>
  );
}
