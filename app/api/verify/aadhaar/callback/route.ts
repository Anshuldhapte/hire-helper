// IDfy posts here when a DigiLocker session ends (the callback_url we give it). There is no
// database yet, so the phone asks IDfy for the result itself (see ../result). This only says
// "received" so IDfy doesn't keep retrying, and logs the status, never the Aadhaar details.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { status?: string; request_id?: string } | null;
  console.info(`DigiLocker callback: ${body?.request_id ?? "?"} ${body?.status ?? "?"}`);
  return Response.json({ received: true });
}
