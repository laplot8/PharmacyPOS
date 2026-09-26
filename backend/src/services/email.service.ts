import { env } from '../config/env';

/**
 * Common HTML Shell wrapper for all Pharmacy POS transactional emails.
 * Ensures strict design consistency, responsive layout, branded header with logo,
 * and standard non-reply system disclaimer in the footer.
 */
function renderEmailShell(title: string, contentHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f4f6f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; }
    .container { max-width: 580px; margin: 30px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05); border: 1px solid #e5e7eb; }
    .header { background: linear-gradient(135deg, #0d9488 0%, #059669 100%); padding: 24px 32px; text-align: center; color: #ffffff; }
    .header-logo { font-size: 24px; font-weight: 800; letter-spacing: -0.5px; text-transform: uppercase; margin: 0; color: #ffffff; text-decoration: none; display: inline-flex; align-items: center; gap: 8px; }
    .header-tagline { font-size: 13px; color: #ccfbf1; margin-top: 4px; font-weight: 500; }
    .body { padding: 32px; color: #374151; font-size: 15px; line-height: 1.6; }
    .badge-otp { background-color: #f0fdf4; border: 2px dashed #16a34a; border-radius: 8px; padding: 16px; text-align: center; margin: 24px 0; }
    .otp-code { font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #15803d; font-family: 'Courier New', monospace; margin: 0; }
    .btn { display: inline-block; background-color: #0d9488; color: #ffffff !important; text-decoration: none; font-weight: 600; padding: 12px 28px; border-radius: 8px; margin-top: 16px; text-align: center; }
    .alert-box { background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 12px 16px; border-radius: 4px; color: #991b1b; font-size: 14px; margin: 20px 0; }
    .info-box { background-color: #f0f9ff; border-left: 4px solid #0284c7; padding: 12px 16px; border-radius: 4px; color: #075985; font-size: 14px; margin: 20px 0; }
    .table-container { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px; }
    .table-container th { background-color: #f8fafc; text-align: left; padding: 10px 12px; border-bottom: 2px solid #e2e8f0; color: #475569; font-weight: 600; }
    .table-container td { padding: 10px 12px; border-bottom: 1px solid #f1f5f9; color: #334155; }
    .footer { background-color: #f9fafb; padding: 24px 32px; border-top: 1px solid #f3f4f6; text-align: center; color: #6b7280; font-size: 13px; line-height: 1.5; }
    .system-notice { background-color: #f3f4f6; color: #4b5563; border-radius: 6px; padding: 10px 14px; font-size: 12px; margin-bottom: 16px; font-weight: 500; display: block; border: 1px dashed #d1d5db; }
    .footer-links { margin-top: 12px; }
    .footer-links a { color: #0d9488; text-decoration: none; margin: 0 8px; font-weight: 500; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 class="header-logo">💊 Pharmacy POS</h1>
      <div class="header-tagline">Smart Pharmacy Management & Point of Sale</div>
    </div>

    <div class="body">
      ${contentHtml}
    </div>

    <div class="footer">
      <div class="system-notice">
        ⚡ <strong>Notice:</strong> This is a system-generated email. Please do not reply directly to this email address.
      </div>
      <p style="margin: 4px 0;">&copy; ${new Date().getFullYear()} Pharmacy POS System. All rights reserved.</p>
      <div class="footer-links">
        <a href="#">Help Center</a> &bull;
        <a href="#">Privacy Policy</a> &bull;
        <a href="#">Contact Support</a>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Generic Brevo Sender Wrapper
 */
async function sendEmailViaBrevo(to: string, name: string, subject: string, htmlContent: string): Promise<void> {
  if (!env.brevoApiKey) {
    // eslint-disable-next-line no-console
    console.log(`[email:dev] Skipping Brevo send to ${to} (${subject}). BREVO_API_KEY is not set.`);
    return;
  }

  try {
    const { BrevoClient } = await import('@getbrevo/brevo');
    const brevo = new BrevoClient({ apiKey: env.brevoApiKey });

    await brevo.transactionalEmails.sendTransacEmail({
      sender: { email: env.brevoSenderEmail, name: env.brevoSenderName },
      to: [{ email: to, name: name || to }],
      subject,
      htmlContent,
    });
  } catch (error) {
    console.error(`[email:error] Failed to send email to ${to}:`, error);
  }
}

// ============================================================================
// EMAIL TEMPLATES & TRIGGERS
// ============================================================================

/**
 * 1. OTP Verification / Password Reset Email
 * Trigger: Registration OTP or Forgot Password OTP request.
 */
export async function sendOtpEmail(
  to: string,
  name: string,
  code: string,
  purpose: 'password_reset' | 'email_verify',
): Promise<void> {
  const isReset = purpose === 'password_reset';
  const subject = isReset ? 'Reset Your Pharmacy POS Password' : 'Verify Your Email Address — Pharmacy POS';

  const content = `
    <h2 style="color: #111827; margin-top: 0;">${isReset ? 'Password Reset Request' : 'Verify Your Email'}</h2>
    <p>Hi <strong>${name}</strong>,</p>
    <p>
      ${
        isReset
          ? 'We received a request to reset the password for your Pharmacy POS account.'
          : 'Thank you for signing up for Pharmacy POS! Please use the 6-digit code below to verify your email address.'
      }
    </p>

    <div class="badge-otp">
      <span style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #166534; font-weight: 700; display: block; margin-bottom: 6px;">Your Verification Code</span>
      <h3 class="otp-code">${code}</h3>
    </div>

    <p style="font-size: 14px; color: #4b5563;">
      ⏱️ This code will expire in <strong>${env.otpExpiresMin} minutes</strong>.
    </p>
    
    <div class="info-box">
      If you did not initiate this request, please ignore this email or contact your administrator immediately.
    </div>
  `;

  const htmlContent = renderEmailShell(subject, content);

  if (!env.brevoApiKey) {
    // Never print OTP values, even in development: terminal/CI logs are frequently retained or
    // shared. Keep the fallback explicit without exposing the authentication secret itself.
    // eslint-disable-next-line no-console
    console.log(`[email:dev] OTP email skipped for ${to} (${purpose}); BREVO_API_KEY is not set.`);
    return;
  }

  await sendEmailViaBrevo(to, name, subject, htmlContent);
}

/**
 * 2. Welcome Email
 * Trigger: When a new pharmacy admin or staff completes registration.
 */
export async function sendWelcomeEmail(to: string, name: string, pharmacyName?: string): Promise<void> {
  const subject = `Welcome to Pharmacy POS${pharmacyName ? ` — ${pharmacyName}` : ''}!`;

  const content = `
    <h2 style="color: #111827; margin-top: 0;">Welcome Aboard! 🎉</h2>
    <p>Hi <strong>${name}</strong>,</p>
    <p>Welcome to <strong>Pharmacy POS</strong> — your all-in-one solution for managing medicine inventory, point of sale transactions, suppliers, and sales analytics seamlessly.</p>

    ${
      pharmacyName
        ? `<div class="info-box"><strong>Pharmacy Profile Created:</strong> ${pharmacyName}</div>`
        : ''
    }

    <p>Here are a few quick things you can do to get started:</p>
    <ul style="padding-left: 20px; line-height: 1.8;">
      <li>📦 Add or import your medicine inventory</li>
      <li>⚡ Perform fast POS sales and print customer receipts</li>
      <li>🔔 Setup low-stock & expiry notifications</li>
      <li>👥 Invite your team members & assign roles</li>
    </ul>

    <p>If you have any questions or need assistance, our support team is always here to help.</p>
  `;

  const htmlContent = renderEmailShell(subject, content);
  await sendEmailViaBrevo(to, name, subject, htmlContent);
}

/**
 * 3. Security Alert: Password Changed Email
 * Trigger: When user password is updated successfully.
 */
export async function sendPasswordChangedEmail(to: string, name: string): Promise<void> {
  const subject = 'Security Alert: Your Password Was Changed — Pharmacy POS';

  const content = `
    <h2 style="color: #111827; margin-top: 0;">Security Alert 🔒</h2>
    <p>Hi <strong>${name}</strong>,</p>
    <p>This email confirms that the password for your Pharmacy POS account was changed on <strong>${new Date().toLocaleString()}</strong>.</p>

    <div class="alert-box">
      <strong>Didn't make this change?</strong><br>
      If you did not change your password, your account may be compromised. Please reset your password immediately or contact your pharmacy system administrator.
    </div>
  `;

  const htmlContent = renderEmailShell(subject, content);
  await sendEmailViaBrevo(to, name, subject, htmlContent);
}

/**
 * 4. Team Member Invitation Email
 * Trigger: Admin invites a user to join an organization.
 */
export async function sendTeamInviteEmail(
  to: string,
  inviterName: string,
  pharmacyName: string,
  role: string,
  inviteCode: string,
): Promise<void> {
  const subject = `Invitation to join ${pharmacyName} on Pharmacy POS`;

  const content = `
    <h2 style="color: #111827; margin-top: 0;">You've Been Invited! 🤝</h2>
    <p>Hi there,</p>
    <p><strong>${inviterName}</strong> has invited you to join <strong>${pharmacyName}</strong> on Pharmacy POS as a <strong>${role}</strong>.</p>

    <div class="badge-otp">
      <span style="font-size: 12px; text-transform: uppercase; color: #166534; font-weight: 700; display: block; margin-bottom: 4px;">Invitation Code</span>
      <h3 class="otp-code">${inviteCode}</h3>
    </div>

    <p>Use this invitation code during registration in the Pharmacy POS app to access your team account.</p>
  `;

  const htmlContent = renderEmailShell(subject, content);
  await sendEmailViaBrevo(to, to, subject, htmlContent);
}

/**
 * 5. Low Stock Alert Email
 * Trigger: Daily stock check or triggered when medicine stock reaches reorder level.
 */
export async function sendLowStockAlertEmail(
  to: string,
  name: string,
  items: Array<{ name: string; currentStock: number; minStock: number }>,
): Promise<void> {
  const subject = `⚠️ Low Stock Warning: ${items.length} Medicines Need Reordering`;

  const tableRows = items
    .map(
      (item) => `
    <tr>
      <td><strong>${item.name}</strong></td>
      <td style="color: #dc2626; font-weight: 700;">${item.currentStock} units</td>
      <td>${item.minStock} units</td>
    </tr>`,
    )
    .join('');

  const content = `
    <h2 style="color: #991b1b; margin-top: 0;">⚠️ Low Stock Inventory Alert</h2>
    <p>Hi <strong>${name}</strong>,</p>
    <p>The following medicine items have dropped below their designated minimum stock thresholds. Please review and reorder from your suppliers:</p>

    <table class="table-container">
      <thead>
        <tr>
          <th>Medicine Name</th>
          <th>Current Stock</th>
          <th>Min Reorder Level</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
    </table>

    <p style="margin-top: 16px;">Log in to your Pharmacy POS dashboard to create purchase orders for these items.</p>
  `;

  const htmlContent = renderEmailShell(subject, content);
  await sendEmailViaBrevo(to, name, subject, htmlContent);
}

/**
 * 6. Batch Expiry Alert Email
 * Trigger: Weekly check for medicine batches expiring within 30/60 days.
 */
export async function sendExpiryAlertEmail(
  to: string,
  name: string,
  items: Array<{ name: string; batchNumber: string; expiryDate: string; quantity: number }>,
): Promise<void> {
  const subject = `🔔 Expiry Alert: ${items.length} Batches Expiring Soon`;

  const tableRows = items
    .map(
      (item) => `
    <tr>
      <td><strong>${item.name}</strong></td>
      <td><code>${item.batchNumber}</code></td>
      <td style="color: #ea580c; font-weight: 600;">${item.expiryDate}</td>
      <td>${item.quantity} units</td>
    </tr>`,
    )
    .join('');

  const content = `
    <h2 style="color: #9a3412; margin-top: 0;">🔔 Near Expiry Stock Alert</h2>
    <p>Hi <strong>${name}</strong>,</p>
    <p>The following medicine batches are approaching their expiry dates. Please audit your inventory to discount or dispose of these batches safely:</p>

    <table class="table-container">
      <thead>
        <tr>
          <th>Medicine</th>
          <th>Batch #</th>
          <th>Expiry Date</th>
          <th>Qty Left</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
    </table>
  `;

  const htmlContent = renderEmailShell(subject, content);
  await sendEmailViaBrevo(to, name, subject, htmlContent);
}

/**
 * 7. Sale Receipt Email
 * Trigger: When a cashier emails a digital receipt to a customer after sale completion.
 */
export async function sendSaleReceiptEmail(
  to: string,
  customerName: string,
  saleNumber: string,
  items: Array<{ name: string; qty: number; unitPrice: number; total: number }>,
  grandTotal: number,
  paymentMethod: string,
  pharmacyName: string,
): Promise<void> {
  const subject = `Receipt #${saleNumber} from ${pharmacyName}`;

  const itemRows = items
    .map(
      (item) => `
    <tr>
      <td>${item.name}</td>
      <td style="text-align: center;">${item.qty}</td>
      <td style="text-align: right;">Rs. ${item.unitPrice.toFixed(2)}</td>
      <td style="text-align: right; font-weight: 600;">Rs. ${item.total.toFixed(2)}</td>
    </tr>`,
    )
    .join('');

  const content = `
    <h2 style="color: #111827; margin-top: 0;">Purchase Receipt 🛍️</h2>
    <p>Hi <strong>${customerName}</strong>,</p>
    <p>Thank you for visiting <strong>${pharmacyName}</strong>! Below are the details of your purchase receipt <strong>#${saleNumber}</strong>.</p>

    <table class="table-container">
      <thead>
        <tr>
          <th>Item</th>
          <th style="text-align: center;">Qty</th>
          <th style="text-align: right;">Price</th>
          <th style="text-align: right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
      </tbody>
    </table>

    <div style="background-color: #f8fafc; border-radius: 8px; padding: 16px; margin-top: 16px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
        <span>Payment Method:</span>
        <strong>${paymentMethod.toUpperCase()}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 18px; font-weight: 800; color: #0d9488; border-top: 1px solid #e2e8f0; padding-top: 8px;">
        <span>Grand Total:</span>
        <span>Rs. ${grandTotal.toFixed(2)}</span>
      </div>
    </div>

    <p style="text-align: center; margin-top: 24px; color: #6b7280;">Thank you for trusting ${pharmacyName} with your healthcare needs!</p>
  `;

  const htmlContent = renderEmailShell(subject, content);
  await sendEmailViaBrevo(to, customerName, subject, htmlContent);
}
