import { z } from "zod";
import { errorResponse } from "@/lib/ai";
import type { AadhaarResultResponse } from "@/lib/account";
import { IdfyError, digilockerReady, getTask, readAadhaar } from "@/lib/idfy";

const RequestSchema = z.object({ requestId: z.uuid() });

// After the owner comes back from DigiLocker: has IDfy got their Aadhaar yet?
// Only the name and last 4 digits are sent back to the phone; the rest is never kept.
export async function POST(request: Request) {
  if (!digilockerReady()) return errorResponse("DigiLocker isn't connected yet.", 400);
  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("Start the Aadhaar check again.", 400);

  try {
    const task = await getTask(parsed.data.requestId);
    if (task?.status === "failed") {
      const declined = /consent|denied|cancel/i.test(`${task.error} ${task.message}`);
      return errorResponse(declined ? "Sharing was not allowed on DigiLocker." : "DigiLocker check failed. Please try again.", 400);
    }
    const aadhaar = task?.status === "completed" ? readAadhaar(task.result) : null;
    if (!aadhaar) return Response.json({ status: "ok", state: "waiting" } satisfies AadhaarResultResponse);
    return Response.json({ status: "ok", state: "done", ...aadhaar } satisfies AadhaarResultResponse);
  } catch (err) {
    console.error(err instanceof IdfyError ? `${err.message} (${err.status ?? "-"})` : err);
    return errorResponse("Couldn't reach IDfy. Please try again.", 502);
  }
}
