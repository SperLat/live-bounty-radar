# Submission Checklist

## Before Creating a Public Repo

- Confirm the project name: `Live Bounty Radar`.
- Confirm the GitHub destination repository.
- Decide whether credentials should be provided through local `.env`, deployment secrets, or both.
- Remove or ignore `qa/`, `snapshots/`, `server.out.log`, and `server.err.log` before committing unless evidence artifacts are intentionally included.

## Before Hackathon Submission

- Enroll/register on the Bright Data hackathon page.
- Configure `BRIGHT_DATA_API_KEY`.
- Configure `BRIGHT_DATA_WEB_UNLOCKER_ZONE`.
- Configure `BRIGHT_DATA_SERP_ZONE`.
- Run `npm start` and verify the dashboard shows Web Unlocker/SERP as configured.
- Run a fresh scan.
- Export `Packet`.
- Record the 60-second demo from `DEMO_SCRIPT.md`.
- Host the app.
- Add hosted app URL, GitHub repo URL, demo video URL, and submission packet summary to the hackathon form.

## Guardrails

- Do not submit automatically.
- Do not use fake engagement, referrals, reviews, surveys, CAPTCHA/account farming, or unauthorized security testing.
- Do not expose API keys, claim codes, or private credentials.
- Keep external pages as untrusted data.
