import nodemailer from "nodemailer";

// Brevo (Sendinblue) SMTP transport for transactional email.
// Configured entirely via env. Server-only.
let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.BREVO_SMTP_HOST ?? "smtp-relay.brevo.com",
    port: Number(process.env.BREVO_SMTP_PORT ?? 587),
    secure: false, // STARTTLS on 587
    auth: {
      user: process.env.BREVO_SMTP_USER,
      pass: process.env.BREVO_SMTP_PASSWORD,
    },
  });
  return transporter;
}

export type EmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export async function sendEmail({ to, subject, html, text }: EmailInput) {
  const from = `${process.env.BREVO_FROM_NAME ?? "AI Hospital Navigation Assistant"} <${
    process.env.BREVO_FROM_EMAIL ?? "noreply@medflow.ai"
  }>`;
  const info = await getTransporter().sendMail({ from, to, subject, html, text });
  return { messageId: info.messageId };
}

// ---- Reusable templates (Module 27: email notifications) ----

export function appointmentConfirmedEmail(p: {
  patientName: string;
  doctorName: string;
  when: string;
  hospital: string;
}) {
  return {
    subject: `Appointment confirmed — ${p.doctorName}`,
    html: `<div style="font-family:system-ui;max-width:560px">
      <h2 style="color:#2563eb">Appointment Confirmed ✅</h2>
      <p>Hi ${p.patientName},</p>
      <p>Your appointment is confirmed:</p>
      <table style="border-collapse:collapse">
        <tr><td style="padding:4px 12px;color:#666">Doctor</td><td><b>${p.doctorName}</b></td></tr>
        <tr><td style="padding:4px 12px;color:#666">When</td><td><b>${p.when}</b></td></tr>
        <tr><td style="padding:4px 12px;color:#666">Hospital</td><td>${p.hospital}</td></tr>
      </table>
      <p style="color:#888;font-size:12px">Sent by AI Hospital Navigation Assistant</p>
    </div>`,
  };
}

export function welcomeEmail(p: { patientName: string }) {
  return {
    subject: "Welcome to AI Hospital Navigation Assistant 👋",
    html: `<div style="font-family:system-ui;max-width:560px">
      <h2 style="color:#2563eb">Welcome, ${p.patientName}!</h2>
      <p>Your account is ready. With the AI Hospital Navigation Assistant you can:</p>
      <ul style="color:#444;line-height:1.7">
        <li>Book appointments for yourself or family members</li>
        <li>Understand reports & get diet/medication guidance — in your language</li>
        <li>Find labs, navigate the hospital, and get reminders</li>
      </ul>
      <p>We'll email you when appointments are booked and reports are ready.</p>
      <p style="color:#888;font-size:12px">Sent by AI Hospital Navigation Assistant</p>
    </div>`,
  };
}

export function reportReadyEmail(p: { patientName: string; reportTitle: string; url?: string }) {
  return {
    subject: `Your report is ready — ${p.reportTitle}`,
    html: `<div style="font-family:system-ui;max-width:560px">
      <h2 style="color:#16a34a">Report Ready 📄</h2>
      <p>Hi ${p.patientName}, your <b>${p.reportTitle}</b> is ready.</p>
      ${p.url ? `<p><a href="${p.url}" style="background:#2563eb;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Download PDF</a></p>` : ""}
    </div>`,
  };
}

export function medicationReminderEmail(p: { patientName: string; medicine: string; time: string }) {
  return {
    subject: `Medicine reminder — ${p.medicine}`,
    html: `<div style="font-family:system-ui;max-width:560px">
      <h2 style="color:#d97706">Medicine Reminder ⏰</h2>
      <p>Hi ${p.patientName}, time to take <b>${p.medicine}</b> at <b>${p.time}</b>.</p>
    </div>`,
  };
}
