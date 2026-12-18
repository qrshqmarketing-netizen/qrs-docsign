# QRS Sign

A small, standalone e-signature app: upload a finished PDF, add the people who need to sign, and each gets their own link. When everyone
has signed, the app builds the signed copy (the original, plus a signatures page and a certificate of completion with the full audit trail)
and emails it to everyone.

Next.js 16 (App Router), plain CSS, `pdf-lib` for PDFs. Email through Resend and storage in Supabase are optional for local use.

## Run it on this computer

```bash
npm install
npm run dev -- -p 3002
```

Open http://localhost:3002 and log in with `dev-password` (only works locally, only while `ADMIN_PASSWORD` isn't set). Documents and PDFs
are kept in `.data/` (git-ignored). Without email set up, the dashboard shows each signing link after sending, to copy and send yourself.

## How it works

| Step | What happens | Where |
| --- | --- | --- |
| Send | Title, PDF (up to 15 MB) and up to 6 signers. The PDF's SHA-256 is recorded. Each signer gets a random link; only its hash is stored. Links last 30 days. | `/documents/new`, `lib/documents.js` |
| Open | The signer reads the PDF (embedded on wider screens, a button on phones). Opening is logged with IP address and browser. | `/sign/<link>` |
| Consent | The signer must tick the electronic records and signature disclosure. Its text and version are saved with the signature. | `lib/config.js` `CONSENT_TEXT` |
| Sign | Typed name (shown in script) or drawn signature. Signers can sign in any order, or decline with a reason (that closes the document). | `components/SignForm.jsx` |
| Complete | When the last person signs: every original page gets the document ID along the bottom; a signatures page and a certificate of completion are added; the signed file's SHA-256 is saved; everyone is emailed the signed PDF. | `lib/pdf.js` |
| Manage | List with status counts, per-signer status, full audit trail, send a new link (the old one stops working), void, download original or signed PDF. | `/`, `/documents/<id>` |
| Verify | Pick a PDF to check it is exactly a signed copy sent from here. The fingerprint is computed in the browser; the file isn't uploaded. | `/verify` |

## Settings

Copy `.env.example` to `.env.local` and fill in what you need. You type the keys in yourself; they never go in the code or git.

- `ADMIN_PASSWORD`: required when deployed. Anyone with it can see every document.
- `BASE_URL`: the public address, for emailed links.
- `RESEND_API_KEY` + `EMAIL_FROM`: email. The From domain must be verified in Resend. `NOTIFY_EMAIL` gets completed documents and declines.
- `SUPABASE_URL` + `SUPABASE_SECRET_KEY`: storage. The table and private bucket come from `supabase/migrations` (`npx supabase db push`). This is needed on Vercel
  or any host whose disk is wiped between requests. It can be the QRS Supabase project (its own table and private bucket) or a new one.

## Deploying (e.g. Vercel)

1. Put this folder in its own private GitHub repository and import it in Vercel.
2. Set the variables above in the Vercel project (at least `ADMIN_PASSWORD`, `BASE_URL`, the Supabase pair, and the Resend pair).
3. Give it its own subdomain, e.g. `sign.yourdomain.com`, and set `BASE_URL` to it.
4. Send yourself a test document and sign it on your phone before sending one to a customer.

## Legal notes (have your attorney review before relying on it)

This follows the requirements of the federal ESIGN Act and California's Uniform Electronic Transactions Act (Civil Code 1633.1 and
following): consumer consent to electronic records before signing, a clear act of signing, the signature tied to the exact document (SHA-256
of the original and of the signed copy), an audit trail (email, time, IP address, browser), and a copy every signer can keep. Still:

- **The consent text** in `lib/config.js` is a starting point. Have it reviewed, and change `CONSENT_VERSION` whenever the wording changes.
- **California home improvement contracts** (Business and Professions Code 7159) need specific content, including the Three-Day Right to
  Cancel notice, in the PDF itself. This app signs whatever PDF you upload; it doesn't check the contract's content.
- **Identity** is the signer's control of their email (the link goes only to them). There is no ID or text-message code check. For
  higher-value contracts, consider adding a one-time code by text before signing.
- **Some documents can't be signed electronically** under UETA (for example wills, and certain notices). Use paper for those.
- **Keep records** for as long as your contracts require. Documents are never deleted by the app.

## Limits of this first version

- Signatures go on a signatures page at the end, not placed on lines inside the PDF (no drag-and-drop fields yet).
- One shared dashboard password; no separate user accounts.
- No automatic reminders; use "Send a new link" on the document page.
- The login attempt limit is per server instance (in memory).
