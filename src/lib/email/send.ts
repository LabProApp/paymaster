import "server-only";

/**
 * Transactional email via Google SMTP (or any SMTP server). Silently no-ops
 * when SMTP env vars are absent so local dev / tests never fail or hang on
 * a missing mail server — callers must not treat email delivery as
 * guaranteed or block a workflow on it.
 */
export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

let cachedTransport: import("nodemailer").Transporter | null | undefined;

async function getTransport() {
  if (cachedTransport !== undefined) return cachedTransport;

  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;

  if (!host || !port || !user || !password) {
    cachedTransport = null;
    return cachedTransport;
  }

  const nodemailer = await import("nodemailer");
  cachedTransport = nodemailer.createTransport({
    host,
    port: Number(port),
    secure: Number(port) === 465,
    auth: { user, pass: password },
  });
  return cachedTransport;
}

export async function sendEmail(input: SendEmailInput): Promise<{ sent: boolean; reason?: string }> {
  const transport = await getTransport();
  if (!transport) {
    return { sent: false, reason: "SMTP is not configured (SMTP_HOST/PORT/USER/PASSWORD)" };
  }

  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: input.to,
      subject: input.subject,
      html: input.html,
    });
    return { sent: true };
  } catch (err) {
    console.error("sendEmail failed", err);
    return { sent: false, reason: err instanceof Error ? err.message : "Unknown error" };
  }
}
