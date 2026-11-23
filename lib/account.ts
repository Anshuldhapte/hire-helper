// Shop owner accounts: who is logged in, their shop details, and what has been verified.
// There is no database yet, so the page keeps these on the phone (see app/accountStore.ts).
import { z } from "zod";

export const SHOP_TYPES = [
  { id: "kirana", label: "Kirana / general store" },
  { id: "food", label: "Café, hotel or food stall" },
  { id: "garage", label: "Garage / service centre" },
  { id: "retail", label: "Clothes, mobile or other shop" },
  { id: "workshop", label: "Workshop / small factory" },
  { id: "warehouse", label: "Godown / warehouse" },
  { id: "other", label: "Other" },
] as const;
export type ShopTypeId = (typeof SHOP_TYPES)[number]["id"];

export const PhoneSchema = z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number");

export const ShopSchema = z.object({
  shopName: z.string().trim().min(2, "Enter the shop name").max(80),
  ownerName: z.string().trim().min(2, "Enter your full name as on Aadhaar").max(80),
  shopType: z.enum(SHOP_TYPES.map((t) => t.id) as [ShopTypeId, ...ShopTypeId[]]),
  area: z.string().trim().min(2, "Enter the area, e.g. Kothrud").max(60),
  address: z.string().trim().min(8, "Enter the full shop address").max(200),
  // GST (15 characters) or Udyam (UDYAM-MH-00-0000000) number; optional.
  businessId: z
    .string()
    .trim()
    .toUpperCase()
    .refine((s) => s === "" || GST.test(s) || UDYAM.test(s), "Not a valid GST or Udyam number")
    .default(""),
  photo: z.string().startsWith("data:image/", "Add a photo of the shop front"), // small JPEG
});
export type Shop = z.infer<typeof ShopSchema>;

const GST = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
const UDYAM = /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/;

// "idfy" = checked by IDfy for real. "demo" = IDfy keys not added yet (see lib/idfy.ts).
const CheckedBy = z.enum(["idfy", "demo"]);

export const ShopPhotoCheckSchema = z.object({
  passed: z.boolean(),
  isShop: z.boolean(),
  isBlur: z.boolean(),
  by: CheckedBy,
  photo: z.string(), // the photo that was checked; a new photo needs a new check
  checkedAt: z.string(),
});

// Only what we need to show "verified": never the full Aadhaar number or the card itself.
export const AadhaarCheckSchema = z.object({
  nameOnAadhaar: z.string(),
  last4: z.string().regex(/^\d{4}$/),
  nameMatches: z.boolean(),
  by: CheckedBy,
  checkedAt: z.string(),
});

export const AccountSchema = z.object({
  phone: PhoneSchema,
  createdAt: z.string(),
  shop: ShopSchema.nullable(),
  shopPhotoCheck: ShopPhotoCheckSchema.nullable(),
  aadhaarCheck: AadhaarCheckSchema.nullable(),
});
export type Account = z.infer<typeof AccountSchema>;
export type ShopPhotoCheck = z.infer<typeof ShopPhotoCheckSchema>;
export type AadhaarCheck = z.infer<typeof AadhaarCheckSchema>;

export const newAccount = (phone: string): Account => ({
  phone,
  createdAt: new Date().toISOString(),
  shop: null,
  shopPhotoCheck: null,
  aadhaarCheck: null,
});

// Same person if every word of the shorter name appears in the longer one, ignoring case,
// dots and order: "Ramesh Patil" matches "PATIL RAMESH SURESH", but not "Suresh Patil".
export function namesMatch(a: string, b: string) {
  const words = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w.length > 1);
  const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  return short.length > 0 && short.every((w) => long.includes(w));
}

// ---- What the verify routes send back ----
type ErrorResponse = { status: "error"; message: string };
export type ShopPhotoResponse = { status: "ok"; isShop: boolean; isBlur: boolean; by: "idfy" | "demo" } | ErrorResponse;
export type AadhaarStartResponse =
  | { status: "ok"; mode: "demo" }
  | { status: "ok"; mode: "idfy"; requestId: string; redirectUrl: string }
  | ErrorResponse;
export type AadhaarResultResponse =
  | { status: "ok"; state: "waiting" }
  | { status: "ok"; state: "done"; name: string; last4: string }
  | ErrorResponse;

// What the owner still has to do before the shop shows as verified.
export function verification(account: Account) {
  const photoOk = !!account.shop && account.shopPhotoCheck?.passed === true && account.shopPhotoCheck.photo === account.shop.photo;
  const aadhaarOk = !!account.shop && account.aadhaarCheck?.nameMatches === true && namesMatch(account.shop.ownerName, account.aadhaarCheck.nameOnAadhaar);
  return { hasShop: !!account.shop, photoOk, aadhaarOk, verified: photoOk && aadhaarOk };
}
