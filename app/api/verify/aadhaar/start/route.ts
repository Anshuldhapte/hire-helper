import { randomUUID } from "node:crypto";
import { errorResponse } from "@/lib/ai";
import type { AadhaarStartResponse } from "@/lib/account";
import { IdfyError, digilockerReady, startDigilocker } from "@/lib/idfy";

// Starts the Aadhaar check. With IDfy keys: a real DigiLocker session. Without: the demo page.
export async function POST(request: Request) {
  if (!digilockerReady()) return Response.json({ status: "ok", mode: "demo" } satisfies AadhaarStartResponse);

  try {
    const origin = new URL(request.url).origin;
    const out = await startDigilocker({
      referenceId: randomUUID(),
      callbackUrl: `${origin}/api/verify/aadhaar/callback`,
      groupId: randomUUID(),
    });
    return Response.json({ status: "ok", mode: "idfy", ...out } satisfies AadhaarStartResponse);
  } catch (err) {
    console.error(err instanceof IdfyError ? `${err.message} (${err.status ?? "-"})` : err);
    return errorResponse("Couldn't start DigiLocker. Please try again.", 502);
  }
}
