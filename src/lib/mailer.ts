import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/*
 * Sends email through the client's Google Workspace mailbox (Gmail SMTP).
 * Vercel / .env:
 *   SMTP_USER  info@nupalremedies.com
 *   SMTP_PASS  a Google "App password" for that account (needs 2-Step Verification on it)
 *   SMTP_FROM_NAME  optional display name (default "Nupal Ayurveda")
 * Without SMTP_USER/SMTP_PASS nothing is sent; the email is only logged.
 */
let transport: Transporter | null = null;

export const mailEnabled = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS?.replace(/\s/g, "") },
    });
  }
  return transport;
}

/** Sends one email. Never throws: a failed email must not break an order. */
export async function sendMail(m: { to: string; subject: string; html: string; text: string }) {
  if (!mailEnabled()) {
    console.info(`[mail] (not configured) to ${m.to}: ${m.subject}`);
    return false;
  }
  try {
    const from = `"${process.env.SMTP_FROM_NAME || "Nupal Ayurveda"}" <${process.env.SMTP_USER}>`;
    await getTransport().sendMail({ from, to: m.to, subject: m.subject, html: m.html, text: m.text });
    return true;
  } catch (e) {
    console.error(`[mail] failed to ${m.to}: ${(e as Error).message}`);
    return false;
  }
}
