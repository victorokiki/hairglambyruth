import nodemailer from 'nodemailer';
import { site } from '@/data/site';

export async function sendEmail(to: string, subject: string, text: string) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

  if (!SMTP_HOST) {
    if (process.env.NODE_ENV === 'production') throw new Error('SMTP_HOST is not set.');
    // On a developer's machine, the link goes to the server log so accounts can be tested without a mailbox.
    console.info(`Email to ${to}: ${subject}\n${text}`);
    return;
  }

  const port = Number(SMTP_PORT ?? 465);
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  await transport.sendMail({ from: `${site.name} <${SMTP_FROM ?? SMTP_USER}>`, to, subject, text });
}
