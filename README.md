# FormZero on Crige

A form backend for your websites. Create a form, put its address in the `action` of any plain HTML form (or post JSON with `fetch`), and every submission lands in one searchable dashboard with a 30-day chart and CSV export. No code to write and nothing to host: Crige runs the app for your team.

Based on the open-source [FormZero](https://github.com/BohdanPetryshyn/formzero) project by Bohdan Petryshyn (MIT licence, taken at commit `a4ddde255457d1e6ddf55b5f24b51809d18501f3`), packaged as a Crige Marketplace app.

## How it works on Crige

- **Dashboard with Crige sign-in.** The dashboard uses your Crige sign-in. There are no separate accounts or passwords. Anyone on your team who can open the app through Crige can manage all forms. Each new form records the email of the person who created it.
- **Public form endpoint.** Websites post to `<app address>/f/<formId>`. This is the only part of the app that anonymous visitors can reach (`crige.json` opens `/f/*`). Copy the address from the form's integration page.
- **Spam protection.** A hidden honeypot field (`_gotcha`), a limit of 10 submissions per 10 minutes per visitor IP address (only a salted hash is stored), a 100 KB body limit, and empty submissions are refused.
- **Thank-you pages.** Visitors can be sent back to a thank-you page on your site. Redirects only go to http(s) addresses.
- **Email alerts with your own Resend key.** Optional. Enter your Resend API key, From address and recipient under **Email notifications** in the dashboard. Nothing is sent until you do.
- **Your data stays in the app.** Forms and submissions are stored in the app's own D1 database. Export submissions as CSV at any time (values a spreadsheet would run as a formula are neutralised). Uploaded files are not stored, only their names. Removing the app removes its database.

## Quick start

1. Install FormZero from the Crige store and open it.
2. Create a form and copy its endpoint address.
3. Use it in your website:

```html
<form action="https://<app address>/f/<formId>" method="POST">
  <input type="email" name="email" required>
  <textarea name="message"></textarea>
  <input type="text" name="_gotcha" style="display:none" tabindex="-1" autocomplete="off">
  <button type="submit">Send</button>
</form>
```

## Paths

- Public: `POST` / `OPTIONS` `<origin>/f/<formId>`.
- `<origin>/api/forms/<formId>/submissions` behaves the same and is kept for local use. Anonymous visitors can't reach it through Crige, so point websites at `/f/<formId>`.
- `GET /api/health` answers without sign-in.
- Everything else needs Crige sign-in. Static files in `dist/client` contain no data.

**Rate limit:** counted per address in the `CF-Connecting-IP` header. Behind Crige the front passes the real client IP in that header. If it is missing, those requests share one `unknown` bucket; `X-Forwarded-For` and `X-Real-IP` are ignored.

## Changes from upstream

- Crige sign-in (`CRIGE-Identity`) replaces better-auth for the whole dashboard.
- New public endpoint `/f/<formId>` with honeypot, per-IP rate limit and size limit.
- The `/success` and `/error` pages are gone; the submission endpoint returns those pages itself.
- Email notifications use Resend instead of SMTP.
- CSV export is formula-safe.
- One clean database migration; the build output is committed in `dist/`.

## Developing

`npm test` runs the sign-in and public endpoint tests (Node 24). After changing `app/` or `workers/`, run `npm run bundle` and commit `dist/`. Crige installs `wrangler.jsonc` as it is, without building.

To try the dashboard locally, pass `--var CRIGE_APP_ID:<id>` and `--var DEV_LOCAL_JWKS:<public key set as JSON>` to `wrangler dev --local`, and send a matching `CRIGE-Identity` header. `DEV_LOCAL_JWKS` only works for requests to `127.0.0.1` or `localhost`.

## Tech stack

- [Cloudflare Workers](https://workers.cloudflare.com/) + [D1](https://developers.cloudflare.com/d1/)
- [React Router v7](https://reactrouter.com/)
- [Tailwind CSS](https://tailwindcss.com/) + [shadcn/ui](https://ui.shadcn.com/)

## Licence

MIT. See [LICENSE](LICENSE). Original work © Bohdan Petryshyn.
