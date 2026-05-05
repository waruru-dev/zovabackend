require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const db = require('./db');
const emailService = require('./emailService');

const app = express();
const PORT = process.env.PORT || 4000;

// ─── Security middleware ───────────────────────────────────────
app.use(helmet());
app.use(express.json());

// CORS — allow your React frontend origin
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map(o => o.trim());

app.use(cors({
  origin: true,
  methods: ['GET', 'POST'],
}));

// Rate limiting — prevents abuse
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Stricter limit on the sample report endpoint specifically
const sampleLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  message: { success: false, message: 'Too many sample report requests from this IP.' },
});

// ─── Free/blocked email domains ──────────────────────────────
const FREE_DOMAINS = new Set([
  'gmail.com','yahoo.com','yahoo.co.ke','hotmail.com','outlook.com',
  'live.com','icloud.com','me.com','aol.com','protonmail.com',
  'proton.me','mail.com','ymail.com','inbox.com','zoho.com',
  'gmx.com','gmx.net','tutanota.com','tutamail.com','yandex.com',
  'yandex.ru','qq.com','163.com','126.com','rediffmail.com',
  'fastmail.com','hushmail.com','msn.com','rocketmail.com',
]);

function getDomain(email) {
  return email.split('@')[1]?.toLowerCase().trim() || '';
}

function isBusinessEmail(email) {
  const domain = getDomain(email);
  if (!domain || !domain.includes('.')) return false;
  return !FREE_DOMAINS.has(domain);
}

// ─────────────────────────────────────────────────────────────
// ROUTES
// ─────────────────────────────────────────────────────────────

/**
 * POST /api/validate-email
 * Check if an email is a valid business email before showing pricing page.
 */
app.post('/api/validate-email', (req, res) => {
  const { email } = req.body;
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ success: false, message: 'Email is required.' });
  }
  const normalised = email.trim().toLowerCase();
  if (!isBusinessEmail(normalised)) {
    return res.status(400).json({
      success: false,
      message: 'Please use a business email address. Gmail and free email providers are not accepted.',
    });
  }

  // Log lead into DB (upsert — no duplicates)
  db.upsertLead(normalised, getDomain(normalised));
  return res.json({ success: true, message: 'Email accepted.' });
});

/**
 * POST /api/sample-report
 * Check domain restriction, send sample report email.
 */
app.post('/api/sample-report', sampleLimiter, async (req, res) => {
  const { email } = req.body;
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ success: false, message: 'Email is required.' });
  }
  const normalised = email.trim().toLowerCase();
  const domain = getDomain(normalised);

  if (!isBusinessEmail(normalised)) {
    return res.status(400).json({
      success: false,
      message: 'Business email required.',
    });
  }

  // Check if this domain has already received a sample report
  const existing = db.getDomainSampleStatus(domain);
  if (existing) {
    return res.status(409).json({
      success: false,
      alreadySent: true,
      message: `A sample report has already been sent to an email under ${domain}. Only one sample report is allowed per organisation. Please contact support@zova.co.ke for a consultation instead.`,
    });
  }

  // Mark domain as used BEFORE sending to prevent race conditions
  db.markDomainSampleSent(domain, normalised);

  // Send the sample report email
  try {
    await emailService.sendSampleReport(normalised);
    // Log the event
    db.logEvent('sample_report_sent', normalised, domain);
    return res.json({
      success: true,
      message: `Sample report dispatched to ${normalised}. Check your inbox shortly.`,
    });
  } catch (err) {
    // Rollback domain mark if email fails
    db.unmarkDomainSample(domain);
    console.error('Email send error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to send sample report. Please try again or contact support@zova.co.ke.',
    });
  }
});

/**
 * POST /api/proposal
 * Send a proposal request notification to support@zova.co.ke.
 */
app.post('/api/proposal', async (req, res) => {
  const { email, plan, total, competitors, branches, cities, fip, frequency } = req.body;
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ success: false, message: 'Email is required.' });
  }
  const normalised = email.trim().toLowerCase();
  if (!isBusinessEmail(normalised)) {
    return res.status(400).json({ success: false, message: 'Business email required.' });
  }

  try {
    await emailService.sendProposalRequest({
      clientEmail: normalised,
      plan: plan || 'subscription',
      total: total || 'N/A',
      competitors: competitors || 0,
      branches: branches || 2,
      cities: cities || 1,
      fip: fip || false,
      frequency: frequency || 'weekly',
    });
    db.logEvent('proposal_requested', normalised, getDomain(normalised));
    return res.json({
      success: true,
      message: 'Proposal request received. You will receive your proposal within 24 hours.',
    });
  } catch (err) {
    console.error('Proposal email error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to send proposal request. Please email support@zova.co.ke directly.',
    });
  }
});

/**
 * GET /api/health
 * Simple health check.
 */
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Start server ─────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ Zova API running on http://localhost:${PORT}`);
});
