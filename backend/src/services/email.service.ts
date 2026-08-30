import { env } from '../config/env';

/**
 * Thin wrapper around Brevo's transactional email API.
 * Falls back to console-logging the OTP in development when BREVO_API_KEY is
 * unset, so auth flows are testable end-to-end without a live Brevo account.
 */
export async function sendOtpEmail(to: string, name: string, code: string, purpose: 'password_reset' | 'email_verify'): Promise<void> {
  const subject = purpose === 'password_reset' ? 'Reset your Pharmatech POS password' : 'Verify your Pharmatech POS email';
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto">
      <h2 style="color:#15803D">Pharmatech POS</h2>
      <p>Hi ${name},</p>
      <p>Your verification code is:</p>
      <p style="font-size:32px;font-weight:700;letter-spacing:6px;color:#14532D">${code}</p>
      <p>This code expires in ${env.otpExpiresMin} minutes. If you didn't request this, ignore this email.</p>
    </div>`;

  if (!env.brevoApiKey) {
    // eslint-disable-next-line no-console
    console.log(`[email:dev] OTP for ${to} (${purpose}) = ${code}`);
    return;
  }

  const { BrevoClient } = await import('@getbrevo/brevo');
  const brevo = new BrevoClient({ apiKey: env.brevoApiKey });

  await brevo.transactionalEmails.sendTransacEmail({
    sender: { email: env.brevoSenderEmail, name: env.brevoSenderName },
    to: [{ email: to, name }],
    subject,
    htmlContent: html,
  });
}
