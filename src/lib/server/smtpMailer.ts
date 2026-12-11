import nodemailer, { Transporter } from 'nodemailer';
import crypto from 'crypto';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface EmailTransmissionLog {
  id: string;
  timestamp: string;
  recipient: string;
  subject: string;
  purpose: string;
  referenceId: string;
  otpMasked: string;
  status: 'DELIVERED' | 'SIMULATED' | 'FAILED';
  transportType: 'REAL_SMTP' | 'ETHEREAL_TEST' | 'LOCAL_TRANSPORTER';
  previewUrl?: string;
  error?: string;
}

// Active SMTP configuration with fallback
let currentConfig: SmtpConfig = {
  host: process.env.SMTP_HOST || '',
  port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587,
  secure: process.env.SMTP_SECURE === 'true',
  user: process.env.SMTP_USER || '',
  pass: process.env.SMTP_PASS || '',
  from: process.env.SMTP_FROM || 'BMC Civic Redressal Portal <noreply@mcgm.gov.in>',
};

let cachedTransporter: Transporter | null = null;
let transportType: 'REAL_SMTP' | 'ETHEREAL_TEST' | 'LOCAL_TRANSPORTER' = 'LOCAL_TRANSPORTER';
const transmissionLogs: EmailTransmissionLog[] = [];

/**
 * Initializes or refreshes the nodemailer Transporter
 */
export async function getTransporter(): Promise<{ transporter: Transporter; type: 'REAL_SMTP' | 'ETHEREAL_TEST' | 'LOCAL_TRANSPORTER' }> {
  // If we already have a working real transporter, return it
  if (cachedTransporter && transportType === 'REAL_SMTP') {
    return { transporter: cachedTransporter, type: transportType };
  }

  // 1. Try real SMTP configuration if host/user provided
  if (currentConfig.host && currentConfig.host.trim().length > 0) {
    try {
      const transporter = nodemailer.createTransport({
        host: currentConfig.host.trim(),
        port: currentConfig.port,
        secure: currentConfig.secure,
        auth: currentConfig.user ? {
          user: currentConfig.user.trim(),
          pass: currentConfig.pass.trim(),
        } : undefined,
        tls: {
          rejectUnauthorized: process.env.NODE_ENV === 'production' && process.env.SMTP_ALLOW_SELF_SIGNED !== 'true',
        },
      });

      // Verify connection asynchronously
      try {
        await transporter.verify();
        console.log(`[SMTP Mailer] Successfully connected to live SMTP Server at ${currentConfig.host}:${currentConfig.port}`);
      } catch (verifyErr: any) {
        console.warn(`[SMTP Mailer] Live SMTP verify notice (${currentConfig.host}):`, verifyErr.message || verifyErr);
      }

      cachedTransporter = transporter;
      transportType = 'REAL_SMTP';
      return { transporter, type: 'REAL_SMTP' };
    } catch (err: any) {
      console.warn('[SMTP Mailer] Failed creating real SMTP transport, falling back:', err.message || err);
    }
  }

  // 2. Try Ethereal test SMTP account for realistic end-to-end testing with preview URLs
  try {
    const testAccount = await nodemailer.createTestAccount();
    const testTransporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });

    console.log(`[SMTP Mailer] Created Ethereal Test SMTP Transport (User: ${testAccount.user})`);
    cachedTransporter = testTransporter;
    transportType = 'ETHEREAL_TEST';
    return { transporter: testTransporter, type: 'ETHEREAL_TEST' };
  } catch (etherealErr: any) {
    console.warn('[SMTP Mailer] Ethereal account creation failed, using local stream transporter:', etherealErr.message || etherealErr);
  }

  // 3. Fallback to stream / json transport for 100% offline uptime
  const localTransporter = nodemailer.createTransport({
    jsonTransport: true,
  });

  cachedTransporter = localTransporter;
  transportType = 'LOCAL_TRANSPORTER';
  return { transporter: localTransporter, type: 'LOCAL_TRANSPORTER' };
}

/**
 * Generates official Municipal Grievance Redressal HTML Email for OTP
 */
function escapeEmailHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOtpEmailHtml(params: {
  otpCode: string;
  recipientName: string;
  recipientEmail: string;
  purpose: string;
  referenceId: string;
  clientIp?: string;
  expiryMinutes?: number;
}): { html: string; text: string } {
  const expiryMins = params.expiryMinutes || 10;
  const expiryTimeStr = new Date(Date.now() + expiryMins * 60 * 1000).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  const nowIso = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const digits = params.otpCode.replace(/[^0-9A-Za-z]/g, '').split('');
  const safeRecipientName = escapeEmailHtml(params.recipientName || 'Citizen');
  const safePurpose = escapeEmailHtml(params.purpose);
  const safeRefId = escapeEmailHtml(params.referenceId);
  const safeRecipientEmail = escapeEmailHtml(params.recipientEmail);
  const safeClientIp = params.clientIp ? escapeEmailHtml(params.clientIp) : '';

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>BMC Municipal Portal OTP Verification</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 0; background-color: #f1f5f9; color: #1e293b; }
    .container { max-width: 580px; margin: 24px auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
    .header { background: linear-gradient(135deg, #1e3a8a 0%, #a16207 100%); color: #ffffff; padding: 28px 24px; text-align: center; }
    .header-badge { display: inline-block; background-color: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.3); border-radius: 9999px; padding: 4px 12px; font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 8px; }
    .header h1 { margin: 0 0 4px 0; font-size: 20px; font-weight: 800; letter-spacing: -0.01em; }
    .header p { margin: 0; font-size: 12px; opacity: 0.9; }
    .content { padding: 32px 28px; }
    .greeting { font-size: 15px; font-weight: 600; color: #0f172a; margin-bottom: 12px; }
    .lead-text { font-size: 13px; line-height: 1.6; color: #475569; margin-bottom: 24px; }
    .otp-card { background: #fafaf9; border: 2px dashed #e0b654; border-radius: 14px; padding: 24px 16px; text-align: center; margin: 20px 0 28px 0; }
    .otp-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #a16207; margin-bottom: 10px; }
    .otp-digits { display: inline-flex; gap: 8px; justify-content: center; }
    .digit-box { display: inline-block; width: 42px; height: 50px; line-height: 50px; font-size: 28px; font-weight: 800; font-family: 'Courier New', Courier, monospace; background: #ffffff; border: 2px solid #a16207; border-radius: 10px; color: #1e3a8a; box-shadow: 0 2px 4px rgba(37,99,235,0.12); margin: 0 3px; }
    .expiry-note { font-size: 12px; color: #b45309; font-weight: 600; margin-top: 14px; background: #fef3c7; display: inline-block; padding: 4px 12px; border-radius: 9999px; }
    .meta-table { width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 12px; color: #64748b; background: #fafaf9; border-radius: 10px; overflow: hidden; }
    .meta-table td { padding: 8px 14px; border-bottom: 1px solid #f1f5f9; }
    .meta-table tr:last-child td { border-bottom: none; }
    .meta-key { font-weight: 600; color: #475569; width: 35%; }
    .meta-val { font-family: monospace; color: #0f172a; }
    .security-notice { background: #eff6ff; border-left: 4px solid #ca8a04; padding: 12px 16px; margin: 24px 0 0 0; border-radius: 0 8px 8px 0; font-size: 11px; line-height: 1.5; color: #292524; }
    .footer { background: #0f172a; color: #94a3b8; padding: 24px; text-align: center; font-size: 11px; line-height: 1.6; }
    .footer a { color: #e0b654; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-badge">🏛️ Official Government Notification</div>
      <h1>Brihanmumbai Municipal Corporation</h1>
      <p>Municipal Grievance Redressal & Citizen Portal (BMC / MCGM)</p>
    </div>
    <div class="content">
      <div class="greeting">Dear ${safeRecipientName},</div>
      <p class="lead-text">
        You have initiated a secure request for <strong>${safePurpose}</strong> on the Municipal Grievance Redressal Portal. 
        Your registered email address was verified in the official database. Use the 6-digit One-Time Password (OTP) below to authenticate your identity.
      </p>

      <div class="otp-card">
        <div class="otp-label">Your 6-Digit Verification Code</div>
        <div class="otp-digits">
          ${digits.map(d => `<span class="digit-box">${escapeEmailHtml(d)}</span>`).join('')}
        </div>
        <br/>
        <div class="expiry-note">⏱️ Code expires in ${expiryMins} minutes (valid until ${escapeEmailHtml(expiryTimeStr)} IST)</div>
      </div>

      <table class="meta-table">
        <tr>
          <td class="meta-key">Reference Tracking ID</td>
          <td class="meta-val">${safeRefId}</td>
        </tr>
        <tr>
          <td class="meta-key">Registered Email</td>
          <td class="meta-val">${safeRecipientEmail}</td>
        </tr>
        <tr>
          <td class="meta-key">Dispatched At</td>
          <td class="meta-val">${escapeEmailHtml(nowIso)}</td>
        </tr>
        ${safeClientIp ? `<tr><td class="meta-key">Request Origin IP</td><td class="meta-val">${safeClientIp}</td></tr>` : ''}
      </table>

      <div class="security-notice">
        <strong>🔒 Statutory Security Warning:</strong> Do NOT disclose this OTP code to anyone. Municipal officers, ward authorities, and helpdesk personnel will NEVER ask for your password or OTP. If you did not initiate this request, please contact the BMC Cyber Vigilance Cell immediately.
      </div>
    </div>
    <div class="footer">
      Brihanmumbai Municipal Corporation (BMC) — Citizen Redressal & Digital Governance<br/>
      Statutory compliance under Digital Personal Data Protection (DPDP) Act 2023.<br/>
      This is an automated system notification. Please do not reply directly to this email.
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
Brihanmumbai Municipal Corporation (BMC)
Official Grievance Redressal & Citizen Portal

Dear ${params.recipientName || 'Citizen'},

You requested ${params.purpose} on the BMC Citizen Redressal Portal.
Your registered email address was verified in the official database.

YOUR 6-DIGIT OTP VERIFICATION CODE:
====================================
>>>  ${params.otpCode}  <<<
====================================

This code will expire in ${expiryMins} minutes (at ${expiryTimeStr} IST).
Reference ID: ${params.referenceId}
Dispatched At: ${nowIso}

SECURITY WARNING: Never share this OTP with anyone, including municipal staff. If you did not request this code, please contact BMC Vigilance immediately.
  `.trim();

  return { html, text };
}

/**
 * Dispatches an OTP verification email using SMTP
 */
export async function sendOtpEmail(params: {
  toEmail: string;
  recipientName: string;
  otpCode: string;
  purpose: string;
  referenceId?: string;
  clientIp?: string;
  expiryMinutes?: number;
}): Promise<{
  success: boolean;
  messageId: string;
  transportType: string;
  previewUrl?: string;
  referenceId: string;
  error?: string;
}> {
  const refId = params.referenceId || `BMC-OTP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const subject = `[BMC Redressal] Verification Code: ${params.otpCode} (Ref: ${refId})`;

  const { html, text } = buildOtpEmailHtml({
    otpCode: params.otpCode,
    recipientName: params.recipientName,
    recipientEmail: params.toEmail,
    purpose: params.purpose,
    referenceId: refId,
    clientIp: params.clientIp,
    expiryMinutes: params.expiryMinutes || 10,
  });

  const maskedOtp = params.otpCode.slice(0, 2) + '**' + params.otpCode.slice(4);

  try {
    const { transporter, type } = await getTransporter();

    const mailOptions = {
      from: currentConfig.from,
      to: params.toEmail,
      subject,
      text,
      html,
      headers: {
        'X-BMC-Reference-ID': refId,
        'X-Priority': '1', // High priority
      },
    };

    const info = await transporter.sendMail(mailOptions);
    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    const messageId = info.messageId || `msg_${Date.now()}`;

    console.log(`[SMTP Mailer] OTP email dispatched to ${params.toEmail} via ${type}. Message ID: ${messageId}`);
    if (previewUrl) {
      console.log(`[SMTP Mailer] Preview URL (Ethereal): ${previewUrl}`);
    }

    const logEntry: EmailTransmissionLog = {
      id: messageId,
      timestamp: new Date().toISOString(),
      recipient: params.toEmail,
      subject,
      purpose: params.purpose,
      referenceId: refId,
      otpMasked: maskedOtp,
      status: 'DELIVERED',
      transportType: type,
      previewUrl,
    };
    transmissionLogs.unshift(logEntry);
    if (transmissionLogs.length > 50) transmissionLogs.pop();

    return {
      success: true,
      messageId,
      transportType: type,
      previewUrl,
      referenceId: refId,
    };
  } catch (sendErr: any) {
    console.error('[SMTP Mailer] Error sending OTP email:', sendErr);
    const logEntry: EmailTransmissionLog = {
      id: `err_${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: params.toEmail,
      subject,
      purpose: params.purpose,
      referenceId: refId,
      otpMasked: maskedOtp,
      status: 'FAILED',
      transportType,
      error: sendErr.message || 'SMTP transport failure',
    };
    transmissionLogs.unshift(logEntry);
    if (transmissionLogs.length > 50) transmissionLogs.pop();

    return {
      success: false,
      messageId: '',
      transportType,
      referenceId: refId,
      error: sendErr.message || 'Failed to dispatch email via SMTP server.',
    };
  }
}

/**
 * Returns current status of the SMTP Mailer service
 */
export function getSmtpStatus(): {
  isConfigured: boolean;
  transportType: string;
  host: string;
  port: number;
  secure: boolean;
  userMasked: string;
  from: string;
  totalTransmissions: number;
  recentLogs: EmailTransmissionLog[];
} {
  const user = currentConfig.user;
  const userMasked = user.length > 3
    ? `${user.slice(0, 2)}***${user.slice(-2)}`
    : (user ? '***' : 'None (Test Mode)');

  return {
    isConfigured: Boolean(currentConfig.host && currentConfig.host.trim().length > 0),
    transportType,
    host: currentConfig.host || 'Ethereal / Internal SMTP Engine',
    port: currentConfig.port,
    secure: currentConfig.secure,
    userMasked,
    from: currentConfig.from,
    totalTransmissions: transmissionLogs.length,
    recentLogs: transmissionLogs.slice(0, 15),
  };
}

/**
 * Updates SMTP configuration at runtime
 */
export async function updateSmtpConfig(newConfig: Partial<SmtpConfig>): Promise<{ success: boolean; message: string }> {
  currentConfig = {
    ...currentConfig,
    ...newConfig,
  };
  cachedTransporter = null; // Invalidate transporter to recreate
  try {
    const { type } = await getTransporter();
    return {
      success: true,
      message: `SMTP configuration updated successfully. Active transport: ${type}`,
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to initialize SMTP with provided settings: ${err.message || err}`,
    };
  }
}
