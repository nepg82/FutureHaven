# FutureHaven — Retirement Tracker (PWA), v2

Tracks retirement accounts for two people separately, with a combined household total, and can back up to a private GitHub repo.

## What's new in this version

- Accounts are grouped by person, each with an editable name (tap the name at the top of each group) and an **institution** field (Fidelity, ADP, etc.)
- The hero number is your combined net worth, with each person's subtotal shown underneath
- Snapshots now save each person's total *and* the combined total — the chart shows all three as separate lines
- A **Settings** page (gear icon, top right) for configuring Git-based backup/sync

## What's in this folder

- `index.html` — the app
- `admin.html` — Git backup settings page
- `manifest.json` — makes it installable
- `service-worker.js` — caches the app so it works offline
- `icons/` — app icons

## Hosting it

PWAs need HTTPS to install properly — you can't just double-click the HTML file. Two free options:

**Netlify Drop** (no account needed) — go to [app.netlify.com/drop](https://app.netlify.com/drop) and drag this whole folder in. You'll get a live URL instantly.

**GitHub Pages** — push this folder to a GitHub repo, then Settings → Pages → set source to your main branch.

## Installing on your phones

Open the hosted URL in Safari (iPhone) or Chrome (Android), then use the Share menu (iPhone) or ⋮ menu (Android) → "Add to Home Screen."

## Setting up Git backup (optional, but recommended for sync)

This is what lets both of you see the same numbers without a shared account or server. **Please read the warning on the Settings page itself before doing this** — short version:

1. On GitHub, create a **new private repository** just for this (e.g. `harbor-backup`).
2. Create a **fine-grained personal access token** at `github.com/settings/personal-access-tokens/new`, scoped to *only* that repository, with **Contents: Read and write** permission and nothing else. The in-app Settings page has these exact steps under "How to create this token."
3. In the app, tap the gear icon → enter your GitHub username, the repo name, and paste the token → **Save settings** → **Test connection**.
4. Do this on both phones, pointing at the same repo.
5. From then on: update balances → **Push to Git**. On the other phone: **Pull from Git** before checking in. It's a couple of taps, not automatic, but it means no third-party service ever touches your data except GitHub itself, under a token you can revoke anytime.

If you'd rather not deal with tokens at all, **Export file / Import file** at the bottom of the main screen still works as a no-setup fallback — export on one phone, send the file over, import on the other.

## A note on privacy

Nothing in this app talks to any server except GitHub's API, and only if you set up backup. All balances, institution names, and the token itself stay in this browser's local storage on each device otherwise. Treat the token like a password — don't set this up on a device other people can access, and revoke it from GitHub if you ever stop using the backup feature.
