import { describe, expect, it } from "vitest";
import { ShopSchema, namesMatch, newAccount, verification, type Account } from "./account";
import { readAadhaar } from "./idfy";
import { matchInviteMessage } from "./whatsapp";

const shop = {
  shopName: "Shree Ganesh Kirana",
  ownerName: "Ramesh Patil",
  shopType: "kirana" as const,
  area: "Kothrud",
  address: "Shop 4, Karve Road, near bus stop",
  businessId: "",
  photo: "data:image/jpeg;base64,AAAA",
};

describe("shop details", () => {
  it("accepts a complete shop, with or without a GST / Udyam number", () => {
    expect(ShopSchema.safeParse(shop).success).toBe(true);
    expect(ShopSchema.safeParse({ ...shop, businessId: "27abcde1234f1z5" }).data?.businessId).toBe("27ABCDE1234F1Z5");
    expect(ShopSchema.safeParse({ ...shop, businessId: "UDYAM-MH-26-0012345" }).success).toBe(true);
  });

  it("rejects a wrong business number or a missing photo", () => {
    expect(ShopSchema.safeParse({ ...shop, businessId: "12345" }).success).toBe(false);
    expect(ShopSchema.safeParse({ ...shop, photo: "" }).success).toBe(false);
  });
});

describe("name on Aadhaar vs owner name", () => {
  it("matches the same person in any order, case or with a middle name", () => {
    expect(namesMatch("Ramesh Patil", "PATIL RAMESH SURESH")).toBe(true);
    expect(namesMatch("R. Ramesh Patil", "Ramesh Patil")).toBe(true);
  });

  it("does not match a different person", () => {
    expect(namesMatch("Ramesh Patil", "Suresh Patil")).toBe(false);
    expect(namesMatch("", "Ramesh Patil")).toBe(false);
  });
});

describe("verified badge", () => {
  const base: Account = { ...newAccount("9876543210"), shop };
  const photoCheck = { passed: true, isShop: true, isBlur: false, by: "demo" as const, photo: shop.photo, checkedAt: "" };
  const aadhaarCheck = { nameOnAadhaar: "RAMESH PATIL", last4: "1234", nameMatches: true, by: "demo" as const, checkedAt: "" };

  it("needs both the shop photo and the Aadhaar check", () => {
    expect(verification(base).verified).toBe(false);
    expect(verification({ ...base, shopPhotoCheck: photoCheck }).verified).toBe(false);
    expect(verification({ ...base, shopPhotoCheck: photoCheck, aadhaarCheck }).verified).toBe(true);
  });

  it("is lost when the photo or the owner name changes", () => {
    const done = { ...base, shopPhotoCheck: photoCheck, aadhaarCheck };
    expect(verification({ ...done, shop: { ...shop, photo: "data:image/jpeg;base64,BBBB" } }).verified).toBe(false);
    expect(verification({ ...done, shop: { ...shop, ownerName: "Suresh Kale" } }).verified).toBe(false);
  });
});

describe("reading IDfy's DigiLocker answer", () => {
  it("keeps only the name and the last 4 digits", () => {
    const result = { source_output: { aadhaar: { name: "Ramesh Patil", uid: "xxxxxxxx1234", address: "Pune" } } };
    expect(readAadhaar(result)).toEqual({ name: "Ramesh Patil", last4: "1234" });
  });

  it("returns nothing until both are there", () => {
    expect(readAadhaar({ source_output: { status: "in_progress" } })).toBeNull();
  });
});

describe("invite from a logged-in shop", () => {
  const job = { roleTitle: "Counter staff", area: "Kothrud", pay: "₹12,000" };
  it("names the shop, and says it is verified only when it is", () => {
    expect(matchInviteMessage("Sachin", job, "tomorrow at 11 am", { name: "Shree Ganesh Kirana", verified: true })).toBe(
      "Namaste Sachin! Shree Ganesh Kirana in Kothrud has a Counter staff job (₹12,000) that matches your Kaam Pakka profile. This shop is verified on Kaam Pakka (owner's Aadhaar and shop photo checked). Can you come for a short interview tomorrow at 11 am? Please reply YES to confirm. You never pay any fee.",
    );
    expect(matchInviteMessage("Sachin", job, "", { name: "Shree Ganesh Kirana", verified: false })).not.toContain("verified");
  });
});
