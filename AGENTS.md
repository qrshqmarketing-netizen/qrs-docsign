<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## QRS Sign: what this app is

Standalone e-signature app (README.md has the full picture and the legal notes). Rules for changes:

- Every page is private and per-request: `lib/auth.js` `isAdmin()` calls `connection()` so nothing is prerendered. Cache Components is
  off on purpose (next.config.mjs). Check `next build` shows every route as `ƒ`.
- Storage goes through `lib/store.js` only (local `.data/` or Supabase REST with the secret key, server-side). Never expose the key or
  Supabase to the browser.
- Signing links: only the token's SHA-256 is stored. Never log or store raw tokens; the dashboard shows new links once, from
  sessionStorage in the sender's tab.
- The audit trail (`doc.events`) is append-only. Never edit or remove events, and keep consent text + version with each signature.
- Changing the consent wording means changing `CONSENT_VERSION`.
- Test with `.data/` locally and example.com addresses; never send test documents to real people.
