import { audit } from "@/lib/audit";
import { safeEqual } from "@/lib/crypto";
import { sendPaymentReminders } from "@/lib/participant";

/** The payment reminder sent without the back-office: POST with "Authorization: Bearer $CRON_SECRET". */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response("Non autorisé", { status: 401 });
  const result = await sendPaymentReminders();
  await audit("system", null, "payment.reminders_sent", undefined, undefined, result);
  return Response.json(result);
}
