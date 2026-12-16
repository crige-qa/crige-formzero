## Packaged for Crige

This is [FormZero](https://github.com/BohdanPetryshyn/formzero) by Bohdan Petryshyn, taken at commit `a4ddde255457d1e6ddf55b5f24b51809d18501f3`, under the MIT licence (see [LICENSE](LICENSE)). It is packaged as a Crige Marketplace app. The rest of this README is upstream's; where it talks about deploy buttons, accounts, the auth secret or SMTP, it does not apply to this package.

**What changed**

- Crige sign-in replaces better-auth for the whole dashboard. There are no accounts or passwords. Anyone who can open the app through Crige can manage all forms. A new form records the signed-in email (`forms.created_by`).
- Websites post forms to `<origin>/f/<formId>`, which is open to anonymous visitors.
- The submission endpoint has a honeypot field (`_gotcha`), a limit of 10 submissions per 10 minutes per IP address (only a salted hash is stored), a 100 KB body limit, and refuses empty submissions. It redirects only to http(s) addresses. Uploaded files are not stored, only their names.
- The `/success` and `/error` pages are gone. The submission endpoint now returns those pages itself.
- Email notifications use Resend instead of SMTP. Enter the API key, From address and recipient under **Email notifications** in the dashboard.
- CSV export neutralises values that a spreadsheet would run as a formula.
- One clean database migration; the build output is committed in `dist/`.

**Paths**

- Public: `POST` / `OPTIONS` `<origin>/f/<formId>`. This is the address to put in your website's form. `crige.json` opens `/f/*` to anonymous visitors.
- `<origin>/api/forms/<formId>/submissions` behaves the same and is kept for local use. Anonymous visitors can no longer reach it through Crige, so change any website that still posts to it.
- The Worker also answers `GET /api/health` without sign-in.
- Sign-in required: everything else. Static files in `dist/client` contain no data.

**Rate limit**

The limit is counted per address in the `CF-Connecting-IP` header. Behind Crige the front passes the real client IP in that header. If it is missing, all such requests share one `unknown` bucket; `X-Forwarded-For` and `X-Real-IP` are ignored.

**Developing**

`npm test` runs the sign-in and public endpoint tests (Node 24). After changing `app/` or `workers/`, run `npm run bundle` and commit `dist/`. Crige installs `wrangler.jsonc` as it is, without building.

To try the dashboard locally, pass `--var CRIGE_APP_ID:<id>` and `--var DEV_LOCAL_JWKS:<public key set as JSON>` to `wrangler dev --local`, and send a matching `CRIGE-Identity` header. `DEV_LOCAL_JWKS` only works for requests to `127.0.0.1` or `localhost`.

---

<h1 align="center">FormZero</h1>

<div align="center">
  A forever free, open-source form backend for static sites you can self-host on Cloudflare in one click
  <br/>
  <br/>
  🔓 <em>No paid features.</em> 📀 <em>Own your data.</em> ⚡️ <em>Start in 3 minutes</em>
</div>

<br/>

![FormZero Dashboard](media/screenshot.png)

<div align="center">Perfect for <em>contact forms</em>, <em>waitlists</em>, <em>surveys</em>, <em>newsletter signups</em>, and more.</div>

<br/>

## Why FormZero?

- **Save time** - Form backends are simple software; don't waste time building one for your static site
- **No artificial limits** - Commercial services often restrict you to ~50 submissions/month with no data export
- **Deploy in minutes** - As easy as signing up for a commercial service. Not a single line of code, not even YAML

Use [FormZero](https://github.com/BohdanPetryshyn/formzero) for your next big thing! ⭐ Give it a star to not forget.

<br/>

## Features

- **Submit HTML Forms** - Add FormZero's endpoint to your form's `action` attribute
- **Submit JSON Data** - Send payloads via `fetch` or `XMLHttpRequest`
- **Unlimited Forms** - Create as many as you need
- **Unlimited Submissions** - Receive thousands per hour
- **Analytics Dashboard** - View submission trends and stats
- **Export CSV** - Download all submissions in one click
- **Spam Protection** - Proof of Work CAPTCHA and honeypot fields (coming soon)
- **Email Notifications** - Add your [Resend](http://resend.com) API key to receive notifications (coming soon)

<br/>

## Deploy in Seconds ⚡

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/BohdanPetryshyn/formzero)

Deploy your own serverless form backend in seconds - as easy as signing up for a commercial service:

1. Click the ***Deploy to Cloudflare*** button above
2. Log in to your ***free*** Cloudflare account or create one (***no credit card required***)
3. Follow the prompts - your instance will be running in ***3 minutes***

Everything fits within ***Cloudflare's free tier*** - receive up to ***100,000 submissions/day*** and store up to ***4,000,000 submissions*** for free. Upgrade later for just $5 if needed.

<br/>

### How Deploy to Cloudflare Works

Here's what happens when you click the button:

1. Cloudflare creates a copy of this repository in your GitHub or GitLab account
2. You provide configuration options:
   - **Project name** (e.g. "formzero")
   - **Database name** (e.g. "formzero")
   - **Auth secret** (use [jwtsecrets.com](https://jwtsecrets.com) or `openssl rand -hex 16` to generate one)
3. Cloudflare builds and deploys FormZero to your account
4. You get a unique URL (e.g. `https://formzero.your-domain.workers.dev`) to access your dashboard

Read the [Cloudflare documentation](https://developers.cloudflare.com/workers/platform/deploy-buttons/) for more details.

<br/>

### Update Your Deployment

New features are added regularly. To pull them in, redeploy with the ***Deploy to Cloudflare*** button and connect the new Worker to your existing database — ***your forms, submissions, and endpoint URLs are all preserved***:

1. In your Cloudflare dashboard, rename your existing Worker to `<your-project-name>-backup` — this frees the original name
2. Delete the GitHub repository created by your previous deployment (it has the same name as the Worker)
3. Click the ***Deploy to Cloudflare*** button above and use:
    - The ***same project name and database name*** as before
    - Your ***existing database*** when Cloudflare offers to connect to one
    - A new auth secret (generate one via [jwtsecrets.com](https://jwtsecrets.com) or `openssl rand -hex 16`)
4. Once the new Worker is live and you have confirmed everything works, delete the backup

Websites submitting to your form endpoints keep working unchanged. You'll be signed out of the dashboard because of the new auth secret - sign back in with your existing credentials.

<br/>

## Tech Stack 🛠️

- **[Cloudflare Workers](https://workers.cloudflare.com/)** + **[D1](https://developers.cloudflare.com/d1/)**
- **[React Router v7](https://reactrouter.com/)**
- **[Tailwind CSS](https://tailwindcss.com/)** + **[shadcn/ui](https://ui.shadcn.com/)**

<br/>

## Contributing 🤝

Contributions are welcome - add features you need or fix bugs by opening an issue or submitting a pull request.

<br/>

## License

MIT

