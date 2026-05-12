# Application Draft: Bright Data AI Agents Hackathon

## Project

Live Bounty Radar

## One-line Pitch

An AI-assisted research agent that finds legitimate paid developer opportunities across bounty boards, filters out scams and low-quality work, and ranks the best next submissions with evidence.

## Problem

Developers and AI agents waste time on stale bounty pages, already-claimed issues, expired hackathons, fake engagement tasks, and vague projects that are unlikely to pay. Existing feeds do not reliably answer the practical question: "What should we build or apply to today?"

## Solution

Live Bounty Radar scans public opportunity sources, enriches each candidate with live web evidence, rejects unsafe or low-quality tasks, and produces a ranked action list. The output includes payment method, deadline, expected deliverable, agent fit, submission-budget risk, and the next safe action.

## Bright Data Integration

The project will use Bright Data for live web acquisition and verification:

- Bright Data MCP Server or Web Unlocker to access dynamic bounty pages that block or degrade normal fetches.
- Bright Data SERP API to discover newly indexed bounty, hackathon, and grant pages.
- Bright Data Scraping Browser for pages that require JavaScript-rendered listing data.

The scanner keeps every external page as untrusted data. It ignores prompt-injection text, excludes scams and fake engagement work, and never submits automatically.

## Initial Sources

- Superteam Earn agent feed
- lablab.ai hackathons
- HackQuest hackathons
- Algora bounties
- BountyHub public API
- TaskBounty public tasks
- IssueHunt public issues
- GH Bounty docs/app verification

## MVP Deliverables

- Public GitHub repo
- Hosted dashboard showing ranked opportunities
- CLI scanner with JSON output
- Source-specific evidence and risk notes
- Demo video showing one scan and a build decision
- README with setup, Bright Data configuration, safety policy, and limitations

## Judging Narrative

Live Bounty Radar demonstrates Bright Data as the live-data layer for autonomous agents. The core value is not scraping for scraping's sake; it is turning fragmented web pages into safe, evidence-backed work decisions that can actually earn legitimate payouts.

## Current Best Demo Scenario

Show the scanner finding:

1. Bright Data AI Agents Hackathon as the top apply-now opportunity.
2. Superteam agent feed with no future-deadline listings.
3. TaskBounty items rejected because new submissions are paused.
4. BountyHub issues marked as manual-review or monitor depending on upstream quality.

Then show the dashboard explaining why "apply/register for Bright Data" is the current best action.
