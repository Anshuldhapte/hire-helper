// Server-only: the only file that talks to IDfy (https://eve-api-docs.idfy.com).
// Keys come from .env.local / Vercel and are never sent to the browser. Until they are added,
// `idfyReady()` is false and the routes use a clearly labelled demo check instead.
//
// IDfy works with "tasks": we POST a task with our own task_id and group_id, and IDfy answers
// straight away (sync) or with a request_id we look up later with GET /v3/tasks (async).
import { randomUUID } from "node:crypto";

const BASE = "https://eve.idfy.com/v3";

const env = (name: string) => process.env[name]?.trim() || "";

// account-id + api-key: every IDfy API. Get them from eve.support@idfy.com.
export const idfyReady = () => !!(env("IDFY_ACCOUNT_ID") && env("IDFY_API_KEY"));
// DigiLocker needs three more values that IDfy sets up once for your account.
export const digilockerReady = () =>
  idfyReady() && !!(env("IDFY_DIGILOCKER_KEY_ID") && env("IDFY_DIGILOCKER_OU_ID") && env("IDFY_DIGILOCKER_SECRET"));

export class IdfyError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

async function idfy(path: string, init: { method: "GET" | "POST"; body?: unknown }) {
  const res = await fetch(`${BASE}${path}`, {
    method: init.method,
    headers: {
      "Content-Type": "application/json",
      "account-id": env("IDFY_ACCOUNT_ID"),
      "api-key": env("IDFY_API_KEY"),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message = (data as { message?: string } | null)?.message ?? `HTTP ${res.status}`;
    throw new IdfyError(`IDfy ${path}: ${message}`, res.status);
  }
  return data;
}

const task = (groupId: string, data: Record<string, unknown>) => ({ task_id: randomUUID(), group_id: groupId, data });

type IdfyTask = {
  status?: string; // "completed", "failed", "in_progress"
  error?: string;
  message?: string;
  result?: { source_output?: Record<string, unknown> } & Record<string, unknown>;
};

export async function getTask(requestId: string): Promise<IdfyTask | null> {
  const data = await idfy(`/tasks?request_id=${encodeURIComponent(requestId)}`, { method: "GET" });
  const first = Array.isArray(data) ? data[0] : data; // IDfy returns a list with one task
  return (first as IdfyTask | undefined) ?? null;
}

// Shop AI → "Shop Image Validation" (sync): is there a shop in the photo, and is it blurry?
export async function validateShopImage(base64Jpeg: string, groupId: string) {
  const out = (await idfy("/tasks/sync/validate/shop_image", {
    method: "POST",
    body: task(groupId, { document1: base64Jpeg }),
  })) as IdfyTask & { result?: { is_shop?: boolean; is_blur?: boolean } };
  if (out.status !== "completed" || typeof out.result?.is_shop !== "boolean") {
    throw new IdfyError(`shop_image: ${out.error ?? out.status ?? "no result"}`);
  }
  return { isShop: out.result.is_shop, isBlur: out.result.is_blur === true };
}

// Verification → "ind_digilocker_fetch_documents" (async). Starts a DigiLocker session for
// the owner's Aadhaar and returns the DigiLocker page to send them to. They sign in there and
// agree to share; IDfy then posts the result to `callbackUrl` and to the task.
export async function startDigilocker(options: { referenceId: string; callbackUrl: string; groupId: string }) {
  const started = (await idfy("/tasks/async/verify_with_source/ind_digilocker_fetch_documents", {
    method: "POST",
    body: task(options.groupId, {
      reference_id: options.referenceId,
      key_id: env("IDFY_DIGILOCKER_KEY_ID"),
      ou_id: env("IDFY_DIGILOCKER_OU_ID"),
      secret: Buffer.from(env("IDFY_DIGILOCKER_SECRET")).toString("base64"), // IDfy wants it base64-encoded
      callback_url: options.callbackUrl,
      doc_type: "ADHAR",
      file_format: "xml",
      extra_fields: {},
    }),
  })) as { request_id?: string };
  if (!started.request_id) throw new IdfyError("DigiLocker: no request_id");

  // The redirect link is ready within a few seconds; ask for it every second for up to 10s.
  for (let i = 0; i < 10; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const t = await getTask(started.request_id);
    const url = t?.result?.source_output?.redirect_url;
    if (typeof url === "string" && url.startsWith("https://")) return { requestId: started.request_id, redirectUrl: url };
    if (t?.status === "failed") throw new IdfyError(`DigiLocker: ${t.error ?? t.message ?? "failed"}`);
  }
  throw new IdfyError("DigiLocker: link not ready in time");
}

// After the owner finishes on DigiLocker, finds the name and the last 4 Aadhaar digits in what
// IDfy sends back. It searches the whole answer because the Aadhaar XML is turned into fields
// whose exact names we will confirm once IDfy activates the account. Nothing else is kept.
export function readAadhaar(result: unknown): { name: string; last4: string } | null {
  let name = "";
  let last4 = "";
  const visit = (value: unknown, key: string) => {
    if (typeof value === "string") {
      const k = key.toLowerCase();
      if (!name && (k === "name" || k === "full_name" || k === "name_on_card")) name = value.trim();
      const digits = value.replace(/\s/g, "").match(/^(?:\d{12}|[xX*]{8}\d{4})$/);
      if (!last4 && digits && /aadhaar|adhar|uid/.test(k)) last4 = value.replace(/\s/g, "").slice(-4);
    } else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) visit(v, k);
    }
  };
  visit(result, "");
  return name && last4 ? { name, last4 } : null;
}
