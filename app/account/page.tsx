"use client";
// The owner's account: shop details with a shop-front photo, then two checks before the shop
// shows as verified: (1) IDfy checks the photo really shows a shop, (2) the owner proves their
// Aadhaar on DigiLocker, and the name on it must match the owner name typed here.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  SHOP_TYPES,
  ShopSchema,
  namesMatch,
  verification,
  type AadhaarResultResponse,
  type AadhaarStartResponse,
  type Account,
  type Shop,
  type ShopPhotoResponse,
  type ShopTypeId,
} from "@/lib/account";
import { PENDING_DIGILOCKER, logOut, updateAccount, useAccount } from "../accountStore";
import { Card, Logo, Notice, Spinner, primaryButton, secondaryButton, type Message } from "../ui";

async function postJson<T>(url: string, body: unknown): Promise<T | { status: "error"; message: string }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });
    return (await res.json()) as T;
  } catch {
    return { status: "error", message: "Couldn't connect. Check your internet and try again." };
  }
}

// Phone photos are several MB; shrink to at most 800px wide JPEG (~100 KB) before saving.
async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.75);
}

const inputClass =
  "mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100";

const by = (who: "idfy" | "demo") => (who === "idfy" ? "Checked by IDfy" : "Demo check · IDfy not connected yet");

export default function AccountPage() {
  const account = useAccount();

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-brand-100 bg-white/70 px-4 pb-5 pt-6">
        <div className="mx-auto flex max-w-[480px] items-start justify-between gap-3">
          <Link href="/" aria-label="Kaam Pakka home">
            <Logo />
          </Link>
          {account && account !== "loading" && (
            <button type="button" onClick={() => logOut()} className={`${secondaryButton} min-h-10 px-3 py-2 text-sm`}>
              Log out
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-4 py-5">
        {account === "loading" ? null : !account ? (
          <Card>
            <h1 className="text-xl font-bold">Please log in first</h1>
            <p className="mt-1 text-base text-muted">Your shop details are saved to your account.</p>
            <Link href="/login?next=/account" className={`${primaryButton} mt-4 w-full`}>
              Log in
            </Link>
          </Card>
        ) : (
          // A fresh screen per account, so one owner's half-typed form never shows for another.
          <AccountScreen key={account.phone} account={account} />
        )}
      </main>
    </div>
  );
}

function AccountScreen({ account }: { account: Account }) {
  const status = verification(account);
  const [editing, setEditing] = useState(!account.shop);

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">Your shop</h1>
        <p className="text-base text-muted">Logged in as +91 {account.phone}</p>
      </div>

      {status.verified ? (
        <p className="rise-in rounded-2xl bg-go-50 p-4 text-base font-semibold text-go-700 ring-1 ring-go-100">
          ✓ Verified shop. Workers will see this badge on your invites.
        </p>
      ) : (
        <p className="rounded-2xl bg-brand-50 p-4 text-base text-brand-700 ring-1 ring-brand-100">
          Verified shops get more replies: workers trust a shop that has proved who it is. 3 steps, about 2 minutes.
        </p>
      )}

      {editing || !account.shop ? (
        <ShopForm saved={account.shop} onDone={() => setEditing(false)} />
      ) : (
        <ShopSummary shop={account.shop} onEdit={() => setEditing(true)} />
      )}

      {account.shop && !editing && (
        <>
          <PhotoCheck account={account} shop={account.shop} />
          <AadhaarCheckCard account={account} shop={account.shop} />
          <Link href="/hire" className={`${primaryButton} w-full`}>
            {status.verified ? "Start hiring →" : "Skip for now, start hiring →"}
          </Link>
        </>
      )}
    </>
  );
}

function StepBadge({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-bold ${done ? "bg-go-600 text-white" : "bg-marigold-400 text-ink"}`}
    >
      {done ? "✓" : n}
    </span>
  );
}

function ShopForm({ saved, onDone }: { saved: Shop | null; onDone: () => void }) {
  const [form, setForm] = useState({
    shopName: saved?.shopName ?? "",
    ownerName: saved?.ownerName ?? "",
    shopType: (saved?.shopType ?? "") as ShopTypeId | "",
    area: saved?.area ?? "",
    address: saved?.address ?? "",
    businessId: saved?.businessId ?? "",
    photo: saved?.photo ?? "",
  });
  const [message, setMessage] = useState<Message>(null);
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const set = (changes: Partial<typeof form>) => setForm((f) => ({ ...f, ...changes }));

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setLoadingPhoto(true);
    try {
      set({ photo: await shrinkPhoto(file) });
      setMessage(null);
    } catch {
      setMessage({ tone: "red", text: "Couldn't open that photo. Please try another one." });
    }
    setLoadingPhoto(false);
  }

  function save() {
    const parsed = ShopSchema.safeParse(form);
    if (!parsed.success) {
      setMessage({ tone: "yellow", text: parsed.error.issues[0]?.message ?? "Please fill in all the details." });
      return;
    }
    const ok = updateAccount((a) => ({ ...a, shop: parsed.data }));
    if (!ok) {
      setMessage({ tone: "red", text: "Couldn't save on this phone (storage full or blocked)." });
      return;
    }
    onDone();
  }

  return (
    <Card>
      <div className="mb-4 flex items-start gap-3">
        <StepBadge n={1} done={false} />
        <div>
          <h2 className="text-xl font-bold leading-tight">Shop details</h2>
          <p className="mt-1 text-base text-muted">Shown to workers you invite.</p>
        </div>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className="text-base font-semibold">
          Shop name
          <input className={inputClass} value={form.shopName} onChange={(e) => set({ shopName: e.target.value })} placeholder="e.g. Shree Ganesh Kirana" />
        </label>
        <label className="text-base font-semibold">
          Owner name (exactly as on Aadhaar)
          <input className={inputClass} value={form.ownerName} onChange={(e) => set({ ownerName: e.target.value })} placeholder="e.g. Ramesh Suresh Patil" />
        </label>
        <label className="text-base font-semibold">
          Type of business
          <select className={inputClass} value={form.shopType} onChange={(e) => set({ shopType: e.target.value as ShopTypeId })}>
            <option value="" disabled>
              Choose one
            </option>
            {SHOP_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-base font-semibold">
          Area
          <input className={inputClass} value={form.area} onChange={(e) => set({ area: e.target.value })} placeholder="e.g. Kothrud, Pune" />
        </label>
        <label className="text-base font-semibold">
          Full shop address
          <textarea
            className={`${inputClass} py-2`}
            rows={2}
            value={form.address}
            onChange={(e) => set({ address: e.target.value })}
            placeholder="Shop no., building, road, landmark"
          />
        </label>
        <label className="text-base font-semibold">
          GST or Udyam number <span className="font-normal text-muted">(optional)</span>
          <input
            className={`${inputClass} uppercase`}
            value={form.businessId}
            onChange={(e) => set({ businessId: e.target.value })}
            placeholder="27ABCDE1234F1Z5 or UDYAM-MH-26-0012345"
          />
        </label>

        <div>
          <p className="text-base font-semibold">Photo of the shop front</p>
          <p className="text-sm text-muted">Stand outside so the board and the counter are both in the photo.</p>
          {form.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- a local data URL, nothing to optimise
            <img src={form.photo} alt="Shop front" className="mt-2 max-h-64 w-full rounded-2xl object-cover ring-1 ring-slate-200" />
          )}
          <label className={`${secondaryButton} mt-2 w-full cursor-pointer`}>
            {loadingPhoto && <Spinner />}
            📷 {form.photo ? "Take a different photo" : "Take or choose a photo"}
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          </label>
        </div>

        <div aria-live="polite">
          <Notice message={message} />
        </div>
        <button type="submit" className={`${primaryButton} w-full`} disabled={loadingPhoto}>
          Save shop details
        </button>
      </form>
    </Card>
  );
}

function ShopSummary({ shop, onEdit }: { shop: Shop; onEdit: () => void }) {
  return (
    <Card>
      <div className="flex items-start gap-3">
        <StepBadge n={1} done />
        <div className="flex-1">
          <h2 className="text-xl font-bold leading-tight">{shop.shopName}</h2>
          <p className="text-base text-muted">
            {SHOP_TYPES.find((t) => t.id === shop.shopType)?.label} · {shop.area}
          </p>
          <p className="mt-1 text-sm text-muted">{shop.address}</p>
          <p className="mt-1 text-sm">Owner: {shop.ownerName}</p>
          {shop.businessId && <p className="text-sm">GST/Udyam: {shop.businessId}</p>}
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL */}
      <img src={shop.photo} alt="Shop front" className="mt-3 max-h-48 w-full rounded-2xl object-cover ring-1 ring-slate-200" />
      <button type="button" onClick={onEdit} className={`${secondaryButton} mt-3 w-full`}>
        Edit details
      </button>
    </Card>
  );
}

function PhotoCheck({ account, shop }: { account: Account; shop: Shop }) {
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const check = account.shopPhotoCheck?.photo === shop.photo ? account.shopPhotoCheck : null;

  async function run() {
    setChecking(true);
    setMessage(null);
    const data = await postJson<ShopPhotoResponse>("/api/verify/shop-photo", { photo: shop.photo });
    setChecking(false);
    if (data.status === "error") return setMessage({ tone: "red", text: data.message });
    updateAccount((a) => ({
      ...a,
      shopPhotoCheck: {
        passed: data.isShop && !data.isBlur,
        isShop: data.isShop,
        isBlur: data.isBlur,
        by: data.by,
        photo: shop.photo,
        checkedAt: new Date().toISOString(),
      },
    }));
  }

  return (
    <Card>
      <div className="mb-3 flex items-start gap-3">
        <StepBadge n={2} done={!!check?.passed} />
        <div>
          <h2 className="text-xl font-bold leading-tight">Check the shop photo</h2>
          <p className="mt-1 text-base text-muted">IDfy Shop AI checks that the photo shows a real shop and is clear.</p>
        </div>
      </div>
      {check?.passed ? (
        <p className="rounded-xl bg-go-50 px-3 py-2 text-base font-semibold text-go-700">
          ✓ Real shop, clear photo <span className="block text-sm font-normal">{by(check.by)}</span>
        </p>
      ) : (
        <>
          {check && (
            <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">
              ✗ {!check.isShop ? "This photo doesn't look like a shop." : "The photo is too blurry or dark."} Tap “Edit details” above
              to take a new photo of the shop front. <span className="block text-sm">{by(check.by)}</span>
            </p>
          )}
          <button type="button" onClick={run} disabled={checking} className={`${primaryButton} w-full`}>
            {checking && <Spinner />}
            {checking ? "Checking photo…" : check ? "Check again" : "Check shop photo"}
          </button>
        </>
      )}
      <div aria-live="polite" className="mt-3">
        <Notice message={message} />
      </div>
    </Card>
  );
}

function AadhaarCheckCard({ account, shop }: { account: Account; shop: Shop }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [pending, setPending] = useState(() => {
    try {
      return window.localStorage.getItem(PENDING_DIGILOCKER);
    } catch {
      return null;
    }
  });
  const check = account.aadhaarCheck;
  const matches = !!check && namesMatch(shop.ownerName, check.nameOnAadhaar);

  async function start() {
    setBusy(true);
    setMessage(null);
    const data = await postJson<AadhaarStartResponse>("/api/verify/aadhaar/start", {});
    if (data.status === "error") {
      setBusy(false);
      return setMessage({ tone: "red", text: data.message });
    }
    if (data.mode === "demo") {
      // Next.js keeps this page's state for when the owner comes back, so don't leave it busy.
      setBusy(false);
      return router.push("/verify/digilocker-demo");
    }
    try {
      window.localStorage.setItem(PENDING_DIGILOCKER, data.requestId);
    } catch {}
    window.location.href = data.redirectUrl; // the real DigiLocker page, via IDfy
  }

  async function fetchResult() {
    if (!pending) return;
    setBusy(true);
    setMessage(null);
    const data = await postJson<AadhaarResultResponse>("/api/verify/aadhaar/result", { requestId: pending });
    setBusy(false);
    if (data.status === "error") return setMessage({ tone: "red", text: data.message });
    if (data.state === "waiting") return setMessage({ tone: "yellow", text: "Not ready yet. Finish on DigiLocker, then tap again." });
    updateAccount((a) => ({
      ...a,
      aadhaarCheck: {
        nameOnAadhaar: data.name,
        last4: data.last4,
        nameMatches: namesMatch(shop.ownerName, data.name),
        by: "idfy",
        checkedAt: new Date().toISOString(),
      },
    }));
    try {
      window.localStorage.removeItem(PENDING_DIGILOCKER);
    } catch {}
    setPending(null);
  }

  return (
    <Card>
      <div className="mb-3 flex items-start gap-3">
        <StepBadge n={3} done={matches} />
        <div>
          <h2 className="text-xl font-bold leading-tight">Verify your Aadhaar</h2>
          <p className="mt-1 text-base text-muted">
            Through DigiLocker, the government app. You sign in there and agree to share. We keep only your name and the last 4
            digits, never the card.
          </p>
        </div>
      </div>
      {check && (
        <p className={`mb-3 rounded-xl px-3 py-2 text-base ${matches ? "bg-go-50 font-semibold text-go-700" : "bg-red-50 text-red-800"}`}>
          {matches ? "✓ " : "✗ "}
          {check.nameOnAadhaar} · XXXX XXXX {check.last4}
          {!matches && <span className="block">The name on Aadhaar doesn&apos;t match the owner name “{shop.ownerName}”. Fix the owner name or verify again.</span>}
          <span className="block text-sm font-normal">{by(check.by)}</span>
        </p>
      )}
      {!matches && (
        <>
          {pending && (
            <button type="button" onClick={fetchResult} disabled={busy} className={`${primaryButton} mb-2 w-full`}>
              {busy && <Spinner />}I&apos;ve finished on DigiLocker: get result
            </button>
          )}
          <button type="button" onClick={start} disabled={busy} className={`${pending ? secondaryButton : primaryButton} w-full`}>
            {busy && !pending && <Spinner />}
            {check || pending ? "Verify again with DigiLocker" : "Verify with DigiLocker"}
          </button>
        </>
      )}
      <div aria-live="polite" className="mt-3">
        <Notice message={message} />
      </div>
    </Card>
  );
}
