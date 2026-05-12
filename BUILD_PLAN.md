# Build Plan

## Working Name

Live Bounty Radar

## Build Path

1. Convert the existing `opportunity-scanner` into a reusable scanner module.
2. Add a dashboard that renders ranked opportunities, source notes, and rejection reasons.
3. Add Bright Data adapters behind environment variables:
   - `BRIGHT_DATA_API_KEY`
   - `BRIGHT_DATA_WEB_UNLOCKER_ZONE`
   - `BRIGHT_DATA_SERP_ZONE`
   - `BRIGHT_DATA_COUNTRY`
   - `BRIGHT_DATA_MODE`
4. Keep normal fetch mode for local development.
5. Add a safety filter for prohibited categories:
   - scams
   - fake engagement
   - reviews/surveys
   - CAPTCHA/account farming
   - unauthorized security testing
   - ToS-violating automation
6. Add exportable JSON and Markdown reports for submissions.
7. Record a short demo video once the hosted app is working.

## App Screens

- Ranked opportunities
- Source health
- Candidate detail
- Safety rejections
- Submission-readiness checklist

## Minimum Useful Workflow

1. Run scan.
2. Review top candidate.
3. Open evidence links.
4. Decide apply, build, monitor, or skip.
5. Export application/submission notes.

## Immediate Blockers

- Bright Data hackathon enrollment requires a user account.
- Bright Data API/MCP credentials are needed before we can demonstrate the required product integration.
- Public repo and hosting should wait until the user approves the project name and destination repository.

## Bright Data Integration Status

Implemented:

- Optional Web Unlocker fetch fallback via `https://api.brightdata.com/request`.
- Optional SERP discovery scan using the same request endpoint.
- Dashboard integration status for Web Unlocker and SERP credentials.
- Markdown submission packet export for hackathon/application work.
- Local `.env` loading for Bright Data credentials.

Not yet verified:

- Real Bright Data credentials have not been provided, so calls are currently in normal fetch mode.

## Recommended Next Action

Enroll in the Bright Data hackathon under the project name `Live Bounty Radar`. After enrollment, provide or configure Bright Data credentials locally so the adapter can be wired and verified.
