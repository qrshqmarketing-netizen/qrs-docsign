// App-wide settings, read from environment variables (.env.local locally, Vercel project settings when deployed).
// Nothing secret has a default: without ADMIN_PASSWORD the dashboard refuses every login in production.

export const APP_NAME = process.env.APP_NAME || 'QRS Sign';
export const COMPANY_NAME = process.env.COMPANY_NAME || 'Quality Roofing Specialists, Inc.';
// The address links in emails point to (no trailing slash), e.g. https://sign.yourdomain.com. Without it, the address the request came in
// on is used (lib/auth.js appUrl).
export const BASE_URL = (process.env.BASE_URL || '').replace(/\/+$/, '');

export const IS_PROD = process.env.NODE_ENV === 'production';

// Upload and signing limits
export const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_SIGNERS = 6;
export const LINK_DAYS = 30; // a signing link stops working this many days after it was sent

// The electronic records and signature disclosure every signer agrees to before signing (ESIGN Act, 15 U.S.C. 7001, and California's
// Uniform Electronic Transactions Act, Civil Code 1633.1 and following). Shown on the signing page and copied into the audit trail with the
// version, so the record says exactly what the signer agreed to. Have an attorney review it before relying on it; change the version when
// the wording changes.
export const CONSENT_VERSION = '2026-12-18';
export const CONSENT_TEXT = [
  `By checking the box, you agree to use electronic records and signatures with ${COMPANY_NAME} for this document, and that your electronic signature is the legal equivalent of your handwritten signature.`,
  'You may ask for a paper copy, or withdraw your consent to electronic records, by contacting the sender before you sign. Withdrawing consent does not affect documents you have already signed.',
  'To sign you need a device with a current web browser and an email address. You will receive the completed document by email as a PDF, which you can download, print and keep.',
];
