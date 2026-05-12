# Live Bounty Radar

Preparation workspace for the Bright Data AI Agents Hackathon.

This folder is not a submission and is not a git repository. It contains a self-contained dashboard, scanner, application draft, and build plan for turning the local opportunity scanner into a public hackathon project.

## Status

- Application concept drafted.
- Self-contained scanner added under `src/scanner/`.
- Scanner covers Bright Data/lablab, HackQuest, BountyHub API, TaskBounty, Superteam Agents, Algora, IssueHunt, GH Bounty, and secondary platform health checks.
- Local dashboard MVP implemented.
- Live scan API implemented at `/api/scan`.
- Markdown submission packet export implemented at `/api/submission-packet`.
- No application submitted.
- No repository created or pushed.

## Run Locally

```powershell
npm start
```

Open:

```text
http://localhost:4317
```

Create a scan snapshot:

```powershell
npm run scan
```

Dashboard exports:

- `JSON`: downloads the current scan result.
- `Packet`: downloads a Markdown packet combining the current ranked scan, Bright Data integration status, application draft, and build plan.

Submission prep files:

- `APPLICATION_DRAFT.md`
- `BUILD_PLAN.md`
- `DEMO_SCRIPT.md`
- `SUBMISSION_CHECKLIST.md`

Core implementation files:

- `server.mjs`
- `src/app.js`
- `src/styles.css`
- `src/scanner/scan.mjs`
- `src/scanner/bright-data.mjs`

## Bright Data Configuration

Copy `.env.example` values into your shell or environment manager before running the app. Do not commit real credentials.

```powershell
$env:BRIGHT_DATA_API_KEY = "..."
$env:BRIGHT_DATA_WEB_UNLOCKER_ZONE = "..."
$env:BRIGHT_DATA_SERP_ZONE = "..."
$env:BRIGHT_DATA_COUNTRY = "us"
$env:BRIGHT_DATA_MODE = "fallback"
npm start
```

You can also create a local `.env` file in this folder using the same keys. The server loads it on startup and does not override shell variables.

Modes:

- `fallback`: use normal fetch first, then Bright Data Web Unlocker if a source fetch fails.
- `always`: use Bright Data Web Unlocker for supported fetches when configured.

The SERP discovery scanner only runs when both `BRIGHT_DATA_API_KEY` and `BRIGHT_DATA_SERP_ZONE` are set.

## Current Verification

- `node --check` passes for the dashboard server, app script, snapshot script, and scanner module.
- `npm run scan` writes JSON snapshots into `snapshots/`.
- Browser smoke checks pass for page identity, populated scan state, filter interaction, console health, and packet export API.
- Desktop and mobile Playwright layout checks show no page-level horizontal overflow; the mobile table scrolls inside its table container.

## Next

Register/enroll in the Bright Data hackathon, then approve a repository target for the public project.
