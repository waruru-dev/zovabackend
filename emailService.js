/**
 * emailService.js — Nodemailer email service
 *
 * Sends:
 *   1. Sample report email → client
 *   2. Proposal request notification → support@zova.co.ke + confirmation → client
 *
 * Configure via .env (see .env.example)
 */

const nodemailer = require('nodemailer');

// ─── Transporter ──────────────────────────────────────────────
function createTransporter() {
  // Production: use SMTP (e.g. Gmail App Password, SendGrid, Brevo, etc.)
  // Development: falls back to Ethereal test account auto-created at startup
  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  // Fallback: log to console in dev (no actual email sent)
  console.warn('⚠️  No SMTP_HOST set. Emails will be logged to console only.');
  return null;
}

const transporter = createTransporter();

async function sendMail(options) {
  if (!transporter) {
    // Dev mode — just log the email
    console.log('\n📧 [DEV EMAIL]');
    console.log('  To:', options.to);
    console.log('  Subject:', options.subject);
    console.log('  Body preview:', options.text?.slice(0, 200));
    console.log('─────────────────────────────────────\n');
    return { messageId: 'dev-mode' };
  }
  return transporter.sendMail({
    from: `"Zova Intelligence" <${process.env.FROM_EMAIL || 'jesseikariuki@gmail.com'}>`,
    ...options,
  });
}

// ─── HTML Template helpers ─────────────────────────────────────
function baseTemplate(content) {
  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  body { margin:0; padding:0; background:#000; font-family:'Segoe UI',Arial,sans-serif; color:#e5e7eb; }
  .wrap { max-width:580px; margin:0 auto; padding:32px 24px; }
  .logo { font-size:22px; font-weight:800; color:#fff; letter-spacing:-0.5px; margin-bottom:32px; }
  .logo span { color:#eab308; }
  .card { background:#0d0d0d; border:1px solid #27272a; border-radius:16px; padding:32px; }
  h1 { font-size:22px; font-weight:700; color:#fff; margin:0 0 12px; }
  p  { font-size:14px; line-height:1.7; color:#9ca3af; margin:0 0 16px; }
  .highlight { color:#eab308; font-weight:600; }
  .pill { display:inline-block; background:#1a1a0a; border:1px solid #eab30860; color:#eab308; border-radius:6px; padding:3px 10px; font-size:12px; font-weight:600; margin-bottom:20px; }
  .cta { display:inline-block; margin-top:24px; background:#eab308; color:#000; font-weight:700; font-size:14px; border-radius:8px; padding:12px 28px; text-decoration:none; }
  .row { display:flex; justify-content:space-between; border-bottom:1px solid #27272a; padding:10px 0; font-size:13px; }
  .row:last-child { border-bottom:none; }
  .label { color:#6b7280; }
  .value { color:#fff; font-weight:500; }
  .footer { margin-top:28px; text-align:center; font-size:11px; color:#4b5563; line-height:1.6; }
  .divider { border:none; border-top:1px solid #27272a; margin:24px 0; }
</style>
</head>
<body>
<div class="wrap">
  <div class="logo">Zova<span> Intelligence</span></div>
  <div class="card">${content}</div>
  <div class="footer">
    Zova Intelligence · Nairobi, Kenya<br>
    support@zova.co.ke · See Your Market. Act Faster.<br><br>
    <a href="#" style="color:#4b5563;">Unsubscribe</a>
  </div>
</div>
</body>
</html>`;
}

// ─── 1. Sample Report Email ────────────────────────────────────
async function sendSampleReport(clientEmail) {
  const html = baseTemplate(`
    <span class="pill">📊 Sample Report</span>
    <h1>Your Sample Intelligence Report</h1>
    <p>Thank you for your interest in <span class="highlight">Zova Intelligence</span>. Your sample competitor intelligence report is attached to this email.</p>
    <p>The report covers:</p>
    <div class="row"><span class="label">Competitor pricing benchmarks</span><span class="value">✓ Included</span></div>
    <div class="row"><span class="label">Promotional activity analysis</span><span class="value">✓ Included</span></div>
    <div class="row"><span class="label">Field intelligence snapshot</span><span class="value">✓ Included</span></div>
    <div class="row"><span class="label">Branch coverage sample</span><span class="value">✓ Included</span></div>
    <hr class="divider">
    <p>Ready to get started with live intelligence for your market? Our team can configure a full solution within 48 hours.</p>
    <a href="https://zova.co.ke/intelligence#consult" class="cta">Request a Consultation →</a>
  `);

  // Send to client
  await sendMail({
    to: clientEmail,
    subject: 'Your Zova Intelligence Sample Report',
    text: `Thank you for your interest in Zova Intelligence. Your sample competitor intelligence report has been prepared. Please find it attached. Contact us at support@zova.co.ke to get started.`,
    html,
    // In production, attach the actual PDF:
    // attachments: [{ filename: 'Zova-Sample-Report.pdf', path: './assets/sample-report.pdf' }],
  });

  // Notify internal team
  await sendMail({
    to: 'support@zova.co.ke',
    subject: `[Zova] Sample Report Requested — ${clientEmail}`,
    text: `A sample report was requested by ${clientEmail} at ${new Date().toISOString()}. Please follow up within 24 hours.`,
    html: baseTemplate(`
      <span class="pill">🔔 Internal Alert</span>
      <h1>New Sample Report Request</h1>
      <div class="row"><span class="label">Email</span><span class="value">${clientEmail}</span></div>
      <div class="row"><span class="label">Domain</span><span class="value">${clientEmail.split('@')[1]}</span></div>
      <div class="row"><span class="label">Time</span><span class="value">${new Date().toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })} EAT</span></div>
      <p style="margin-top:20px;">A sample report was dispatched automatically. Follow up with a personalised outreach within 24 hours.</p>
    `),
  });
}

// ─── 2. Proposal Request ───────────────────────────────────────
async function sendProposalRequest({ clientEmail, plan, total, competitors, branches, cities, fip, frequency }) {
  const planLabel = plan.charAt(0).toUpperCase() + plan.slice(1);

  // Confirmation to client
  const clientHtml = baseTemplate(`
    <span class="pill">📩 Proposal Request</span>
    <h1>We've received your request</h1>
    <p>Thank you for your interest in <span class="highlight">Zova Intelligence</span>. Your proposal request has been received and is being prepared by our intelligence team.</p>
    <p>You will receive a customised proposal at <span class="highlight">${clientEmail}</span> within <span class="highlight">24 hours</span>.</p>
    <hr class="divider">
    <p style="font-size:13px;color:#6b7280;margin-bottom:8px;">Your configuration summary:</p>
    <div class="row"><span class="label">Plan</span><span class="value">${planLabel}</span></div>
    <div class="row"><span class="label">Competitors tracked</span><span class="value">${competitors}</span></div>
    <div class="row"><span class="label">Branches</span><span class="value">${branches}</span></div>
    <div class="row"><span class="label">Cities</span><span class="value">${cities}</span></div>
    <div class="row"><span class="label">Field Intelligence (FIP)</span><span class="value">${fip ? 'Yes' : 'No'}</span></div>
    <div class="row"><span class="label">Reporting frequency</span><span class="value">${frequency}</span></div>
    <div class="row"><span class="label">Estimated monthly investment</span><span class="value">${total}</span></div>
    <hr class="divider">
    <p>Questions in the meantime? Reply to this email or reach us at <span class="highlight">support@zova.co.ke</span>.</p>
  `);

  await sendMail({
    to: clientEmail,
    subject: 'Zova Intelligence — Proposal Request Received',
    text: `We've received your proposal request. A customised intelligence proposal will be delivered to ${clientEmail} within 24 hours. Questions? Contact support@zova.co.ke`,
    html: clientHtml,
  });

  // Internal notification to support
  const internalHtml = baseTemplate(`
    <span class="pill">🔔 New Proposal Request</span>
    <h1>Proposal Request — Action Required</h1>
    <div class="row"><span class="label">Client email</span><span class="value">${clientEmail}</span></div>
    <div class="row"><span class="label">Domain</span><span class="value">${clientEmail.split('@')[1]}</span></div>
    <div class="row"><span class="label">Plan selected</span><span class="value">${planLabel}</span></div>
    <div class="row"><span class="label">Competitors tracked</span><span class="value">${competitors}</span></div>
    <div class="row"><span class="label">Branches</span><span class="value">${branches}</span></div>
    <div class="row"><span class="label">Cities</span><span class="value">${cities}</span></div>
    <div class="row"><span class="label">Field Intelligence (FIP)</span><span class="value">${fip ? 'Yes' : 'No'}</span></div>
    <div class="row"><span class="label">Reporting frequency</span><span class="value">${frequency}</span></div>
    <div class="row"><span class="label">Estimated monthly</span><span class="value">${total}</span></div>
    <div class="row"><span class="label">Requested at</span><span class="value">${new Date().toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })} EAT</span></div>
    <p style="margin-top:20px;color:#f87171;font-weight:600;">⏰ SLA: Proposal must be sent within 24 hours.</p>
  `);

  await sendMail({
    to: 'support@zova.co.ke',
    subject: `[Zova] New Proposal Request — ${clientEmail} (${planLabel} plan)`,
    text: `New proposal request from ${clientEmail}. Plan: ${planLabel}. Estimated: ${total}. Respond within 24 hours.`,
    html: internalHtml,
  });
}

module.exports = { sendSampleReport, sendProposalRequest };
