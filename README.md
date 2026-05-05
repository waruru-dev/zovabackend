# Zova Intelligence — Backend API

Node.js/Express API for domain tracking, lead capture, and email dispatch.

## Stack
- **Runtime**: Node.js 18+
- **Framework**: Express
- **Database**: SQLite via `better-sqlite3` (zero config, file-based)
- **Email**: Nodemailer (SMTP)
- **Security**: Helmet, CORS, Rate limiting

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env with your SMTP credentials and allowed origins
```

### 3. Run in development
```bash
npm run dev        # requires nodemon
# or
npm start
```

API will be live at: `http://localhost:4000`

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/validate-email` | Validate business email, log lead |
| `POST` | `/api/sample-report` | Check domain + send sample report |
| `POST` | `/api/proposal` | Send proposal request to support |
| `GET`  | `/api/health` | Health check |

### POST /api/validate-email
```json
{ "email": "john@company.com" }
```
Returns `200` if business email, `400` if free/invalid domain.

### POST /api/sample-report
```json
{ "email": "john@company.com" }
```
- Returns `200` if sent successfully
- Returns `409` with `alreadySent: true` if domain already used
- Marks domain in DB to prevent duplicate reports

### POST /api/proposal
```json
{
  "email": "john@company.com",
  "plan": "subscription",
  "total": "KSh 150,000",
  "competitors": 5,
  "branches": 3,
  "cities": 2,
  "fip": true,
  "frequency": "weekly"
}
```

---

## Email Setup Options

### Option A: Gmail (easiest for testing)
1. Enable 2FA on your Google account
2. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
3. Generate an App Password
4. Add to `.env`:
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=your-16-char-app-password
```

### Option B: Brevo (free — 300 emails/day, recommended for production)
1. Sign up at [brevo.com](https://brevo.com)
2. Get SMTP credentials from Settings → SMTP & API
3. Add to `.env`:
```
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=your@email.com
SMTP_PASS=your-brevo-smtp-key
```

### Option C: SendGrid
```
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=SG.your-sendgrid-key
```

---

## Deployment (Railway / Render / VPS)

### Railway (recommended — free tier available)
```bash
npm install -g @railway/cli
railway login
railway init
railway up
```
Set environment variables in the Railway dashboard.

### Render
1. Connect your GitHub repo
2. Set build command: `npm install`
3. Set start command: `npm start`
4. Add environment variables in Render dashboard

### VPS (Ubuntu)
```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Clone and run
git clone your-repo && cd zova-api
npm install --production
cp .env.example .env && nano .env

# Run with PM2
npm install -g pm2
pm2 start server.js --name zova-api
pm2 save && pm2 startup
```

---

## Database

SQLite file (`zova.db`) is auto-created on first run. Tables:

- `leads` — all validated emails from the gate form
- `sample_domains` — domains that received a sample report (one per domain enforced)
- `events` — audit log of all key actions

To view the database:
```bash
npx better-sqlite3 zova.db
# or install DB Browser for SQLite (GUI)
```

---

## Updating pricing.html

In `pricing.html`, update the API base URL at the top of the `<script>` tag:
```javascript
const API_BASE = 'https://your-api-domain.com';  // change this
```

---

## File Structure
```
zova-api/
├── server.js        ← Express app + routes
├── db.js            ← SQLite database layer
├── emailService.js  ← Nodemailer email templates
├── pricing.html     ← Updated frontend (copy to React public/)
├── .env.example     ← Environment variable template
├── .env             ← Your actual config (never commit this)
├── .gitignore
├── package.json
└── zova.db          ← Auto-created SQLite database
```
