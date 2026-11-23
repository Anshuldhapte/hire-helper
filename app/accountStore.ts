"use client";
// Demo user system: accounts and the logged-in phone number are kept on this phone
// (localStorage) until there is a real database. Logging out only forgets the session.
import { useSyncExternalStore } from "react";
import { AccountSchema, newAccount, type Account } from "@/lib/account";

const ACCOUNTS = "kaam-pakka-accounts";
const SESSION = "kaam-pakka-session";
const CHANGED = "kaam-pakka-account-changed";
// The IDfy request id while the owner is away on the real DigiLocker page.
export const PENDING_DIGILOCKER = "kaam-pakka-digilocker-pending";

function readRaw(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // storage blocked (private mode etc.)
  }
}

let cachedKey = "";
let cached: Account | null = null;

function allAccounts(): Account[] {
  try {
    const list: unknown = JSON.parse(readRaw(ACCOUNTS) ?? "[]");
    return Array.isArray(list)
      ? list.flatMap((item) => {
          const a = AccountSchema.safeParse(item);
          return a.success ? [a.data] : [];
        })
      : [];
  } catch {
    return [];
  }
}

// The logged-in account, re-read only when storage changes.
function readSession(): Account | null {
  const phone = readRaw(SESSION);
  const key = `${phone}|${readRaw(ACCOUNTS)}`;
  if (key === cachedKey) return cached;
  cachedKey = key;
  cached = phone ? (allAccounts().find((a) => a.phone === phone) ?? null) : null;
  return cached;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

const LOADING = "loading" as const;
const loadedSubscribe = () => () => {};

// `"loading"` until the page is running in the browser, then the account or null.
export function useAccount(): Account | null | typeof LOADING {
  const loaded = useSyncExternalStore(loadedSubscribe, () => true, () => false);
  const account = useSyncExternalStore(subscribe, readSession, () => null);
  return loaded ? account : LOADING;
}

function write(accounts: Account[], phone: string | null) {
  try {
    window.localStorage.setItem(ACCOUNTS, JSON.stringify(accounts));
    if (phone) window.localStorage.setItem(SESSION, phone);
    else window.localStorage.removeItem(SESSION);
    window.dispatchEvent(new Event(CHANGED));
    return true;
  } catch {
    return false; // e.g. storage full because of a very large photo
  }
}

// Logs in with a checked phone number, creating the account the first time.
// Returns the account, or null if the browser blocks storage.
export function logIn(phone: string): Account | null {
  const accounts = allAccounts();
  const account = accounts.find((a) => a.phone === phone) ?? newAccount(phone);
  const saved = write(accounts.includes(account) ? accounts : [...accounts, account], phone);
  return saved ? account : null;
}

export function logOut() {
  return write(allAccounts(), null);
}

// Changes the logged-in account. Returns false if nobody is logged in or saving failed.
export function updateAccount(change: (a: Account) => Account) {
  const phone = readRaw(SESSION);
  const accounts = allAccounts();
  const i = accounts.findIndex((a) => a.phone === phone);
  if (!phone || i < 0) return false;
  accounts[i] = change(accounts[i]);
  return write(accounts, phone);
}
