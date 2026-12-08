import { randomUUID } from "node:crypto";
import { rateLimit } from "@/lib/rateLimit";
import { z } from "zod";
import { aiErrorResponse, askForJson, errorResponse } from "@/lib/ai";
import type { ShopPhotoResponse } from "@/lib/account";
import { IdfyError, idfyReady, validateShopImage } from "@/lib/idfy";

// The phone shrinks the photo to a small JPEG first, so anything bigger is a mistake.
const RequestSchema = z.object({
  photo: z
    .string()
    .max(1_500_000)
    .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
});

const DemoSchema = z.object({ isShop: z.boolean(), isBlur: z.boolean() });

export async function POST(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("Please add a clear photo of the shop front.", 400);
  const base64 = parsed.data.photo.slice(parsed.data.photo.indexOf(",") + 1);

  // Real check: IDfy Shop AI.
  if (idfyReady()) {
    try {
      const out = await validateShopImage(base64, randomUUID());
      return Response.json({ status: "ok", ...out, by: "idfy" } satisfies ShopPhotoResponse);
    } catch (err) {
      console.error(err instanceof IdfyError ? `${err.message} (${err.status ?? "-"})` : err);
      return errorResponse("Couldn't reach IDfy to check the photo. Please try again.", 502);
    }
  }

  // Demo check until IDfy keys are added: our AI answers the same two questions IDfy does.
  try {
    const out = await askForJson({
      system:
        "You check photos for a hiring app. isShop: true only if the photo clearly shows a real shop, stall, garage, workshop or business premises (a storefront, counter, shelves of goods, signboard). Screens, documents, people alone, homes, landscapes are false. isBlur: true if the photo is too blurry or dark to see clearly.",
      prompt: "Does this photo show a shop or business premises, and is it blurry?",
      image: { mimeType: "image/jpeg", data: base64 },
      schema: DemoSchema,
      timeoutMs: 15_000,
    });
    return Response.json({ status: "ok", ...out, by: "demo" } satisfies ShopPhotoResponse);
  } catch (err) {
    return aiErrorResponse(err);
  }
}
