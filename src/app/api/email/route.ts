import { NextResponse } from "next/server";
import { z } from "zod";
import {
  sendEmail,
  appointmentConfirmedEmail,
  reportReadyEmail,
  medicationReminderEmail,
  welcomeEmail,
} from "@/lib/email/brevo";

export const runtime = "nodejs";

// Sends transactional email via Brevo SMTP. Either a templated email
// (`template` + `data`) or a raw `subject`/`html`.
const Body = z.object({
  to: z.string().email(),
  template: z
    .enum(["appointment_confirmed", "report_ready", "medication_reminder", "welcome", "custom"])
    .default("custom"),
  data: z.record(z.any()).optional(),
  subject: z.string().optional(),
  html: z.string().optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const { to, template, data, subject, html } = parsed.data;

  let payload: { subject: string; html: string };
  switch (template) {
    case "appointment_confirmed":
      payload = appointmentConfirmedEmail(data as any);
      break;
    case "report_ready":
      payload = reportReadyEmail(data as any);
      break;
    case "medication_reminder":
      payload = medicationReminderEmail(data as any);
      break;
    case "welcome":
      payload = welcomeEmail(data as any);
      break;
    default:
      if (!subject || !html) {
        return NextResponse.json(
          { error: "subject and html required for custom email" },
          { status: 400 }
        );
      }
      payload = { subject, html };
  }

  try {
    const res = await sendEmail({ to, ...payload });
    return NextResponse.json({ ok: true, ...res });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "Email send failed" },
      { status: 500 }
    );
  }
}
