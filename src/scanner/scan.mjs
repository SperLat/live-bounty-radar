import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import {
  fetchWithWebUnlocker,
  getBrightDataStatus,
  searchWithSerp
} from "./bright-data.mjs";

const SCANNER_DIR = import.meta.dirname;
const PROJECT_ROOT = path.resolve(SCANNER_DIR, "..", "..");
const WORKSPACE_ROOT = path.resolve(PROJECT_ROOT, "..");
const SECRET_PATHS = [
  path.join(PROJECT_ROOT, ".superteam-agent.secret.json"),
  path.join(WORKSPACE_ROOT, ".superteam-agent.secret.json"),
  path.join(process.cwd(), ".superteam-agent.secret.json"),
  path.join(process.cwd(), "..", ".superteam-agent.secret.json")
];
let now = new Date();

const BLOCKED_KEYWORDS = [
  "captcha",
  "review",
  "upvote",
  "like and retweet",
  "retweet",
  "follow",
  "referral",
  "intro via email",
  "survey",
  "airdrop",
  "kyc",
  "traffic",
  "followers",
  "fake engagement",
  "scrape personal",
  "botnet",
  "lewd",
  "genital",
  "vore"
];

const SOURCE_URLS = {
  superteamAgents: "https://superteam.fun/api/agents/listings/live?take=50",
  algora: "https://algora.io/bounties",
  issuehunt: "https://oss.issuehunt.io/issues",
  ghBounty: "https://www.ghbounty.com/",
  bountyHub: "https://www.bountyhub.dev/",
  bountyHubApi: "https://api.bountyhub.dev/api/bounties?page=1&limit=30&filters=%7B%22solved%22%3Afalse%7D",
  brightDataHackathon: "https://lablab.ai/ai-hackathons/brightdata-ai-agents-web-data-hackathon",
  hackQuest0g: "https://www.hackquest.io/hackathons/0G-APAC-Hackathon",
  taskBountyBrowse: "https://www.task-bounty.com/browse",
  bountycaster: "https://www.bountycaster.xyz/",
  clawhunt: "https://clawhunt.sh/",
  clawtasks: "https://clawtasks.com/",
  bountypay: "https://bountypay.luccilabs.xyz/"
};

function hasFlag(flag) {
  return process.argv.includes(flag);
}

function textSnippet(value, max = 180) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function stripTags(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function absoluteUrl(href, base) {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

function extractAnchors(html, base) {
  const anchors = [];
  const pattern = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(pattern)) {
    const href = absoluteUrl(match[1], base);
    const text = stripTags(match[2]);
    if (href && text) anchors.push({ href, text });
  }
  return anchors;
}

function containsBlockedKeyword(text) {
  const lower = String(text || "").toLowerCase();
  return BLOCKED_KEYWORDS.find((word) => lower.includes(word));
}

function parseUsdAmount(text) {
  const match = String(text || "").match(/\$[\s]*([0-9][0-9,]*(?:\.[0-9]+)?)/);
  if (!match) return null;
  return Number(match[1].replace(/,/g, ""));
}

function parsePullRequests(text) {
  const match = String(text || "").match(/([0-9]+)\s+pull request/i);
  return match ? Number(match[1]) : null;
}

function daysUntil(dateLike) {
  if (!dateLike) return null;
  const date = new Date(dateLike);
  if (Number.isNaN(date.getTime())) return null;
  return Math.round((date.getTime() - now.getTime()) / 86400000);
}

function isPastDate(dateLike) {
  if (!dateLike) return false;
  const date = new Date(dateLike);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() < now.getTime();
}

function scoreCandidate(candidate) {
  let score = 0;

  if (candidate.status === "apply-now") score += 45;
  if (candidate.status === "actionable") score += 40;
  if (candidate.status === "manual-review") score += 15;
  if (candidate.status === "monitor") score += 8;
  if (candidate.blocked) score -= 50;

  if (candidate.payout?.method?.includes("cash")) score += 8;
  if (candidate.payout?.method?.includes("crypto")) score += 8;
  if (candidate.payout?.method?.includes("PayPal")) score += 6;
  if (candidate.payout?.method?.includes("Stripe")) score += 4;
  if (candidate.payout?.method?.includes("USDT")) score += 8;

  if (candidate.agentFit === "high") score += 20;
  if (candidate.agentFit === "medium") score += 10;
  if (candidate.agentFit === "low") score -= 10;

  if (candidate.amountUsd) {
    if (candidate.amountUsd >= 2500) score += 10;
    else if (candidate.amountUsd >= 500) score += 6;
    else if (candidate.amountUsd < 50) score -= 8;
  }

  if (candidate.deadlineDays !== null && candidate.deadlineDays !== undefined) {
    if (candidate.deadlineDays < 0) score -= 100;
    else if (candidate.deadlineDays <= 2) score -= 10;
    else if (candidate.deadlineDays <= 14) score += 8;
  }

  if (candidate.competition === "high") score -= 8;
  if (candidate.competition === "low") score += 6;
  if (candidate.risk === "high") score -= 20;
  if (candidate.risk === "medium") score -= 6;

  return score;
}

async function fetchText(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 20000);
  try {
    const brightData = getBrightDataStatus();
    const shouldUseBrightData = options.useBrightData || brightData.mode === "always";
    if (shouldUseBrightData && brightData.webUnlockerConfigured) {
      return await fetchWithWebUnlocker(url, {
        dataFormat: options.dataFormat,
        country: options.country
      });
    }

    const response = await fetch(url, {
      headers: {
        "accept": options.accept || "text/html,application/json;q=0.9,*/*;q=0.8",
        "user-agent": "CodexOpportunityScanner/0.1"
      },
      signal: controller.signal,
      ...options.fetchOptions
    });
    const body = await response.text();
    return { ok: response.ok, status: response.status, body, url: response.url };
  } catch (error) {
    const brightData = getBrightDataStatus();
    if (brightData.mode === "fallback" && brightData.webUnlockerConfigured && !options.skipBrightDataFallback) {
      return await fetchWithWebUnlocker(url, {
        dataFormat: options.dataFormat,
        country: options.country
      });
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function readSuperteamSecret() {
  for (const secretPath of SECRET_PATHS) {
    try {
      const raw = await fs.readFile(secretPath, "utf8");
      const parsed = JSON.parse(raw.replace(/^\uFEFF/, ""));
      if (parsed.apiKey) return parsed;
    } catch {
      // Try the next likely location.
    }
  }
  return null;
}

function normalizeSuperteamListing(item) {
  const deadlineDays = daysUntil(item.deadline);
  const expired = isPastDate(item.deadline);
  const winnersAnnounced = Boolean(item.isWinnersAnnounced || item.winnersAnnouncedAt);
  const blocked = containsBlockedKeyword(item.title);
  const status = !expired && !winnersAnnounced && !blocked ? "actionable" : "monitor";
  const reasons = [];

  if (expired) reasons.push(`deadline passed (${item.deadline})`);
  if (winnersAnnounced) reasons.push("winners already announced");
  if (blocked) reasons.push(`blocked keyword: ${blocked}`);
  if (!reasons.length) reasons.push(`${item.agentAccess} listing is still open`);

  return {
    source: "Superteam Agents",
    title: item.title,
    url: `https://superteam.fun/earn/${item.slug}`,
    type: item.type,
    status,
    amountUsd: Number(item.rewardAmount) || null,
    token: item.token || null,
    payout: { method: "crypto", token: item.token || "unknown" },
    deadline: item.deadline || null,
    deadlineDays,
    agentFit: item.agentAccess === "AGENT_ONLY" || item.agentAccess === "AGENT_ALLOWED" ? "high" : "low",
    competition: item._count?.Submission > 100 ? "high" : "unknown",
    risk: expired || winnersAnnounced ? "high" : "medium",
    reason: reasons.join("; "),
    nextAction: status === "actionable" ? "Fetch listing details and scope a real deliverable." : "Ignore unless re-opened or a new agent listing appears."
  };
}

async function scanSuperteamAgents() {
  const secret = await readSuperteamSecret();
  if (!secret) {
    return {
      source: "Superteam Agents",
      candidates: [],
      note: "No local Superteam agent secret found."
    };
  }

  const response = await fetchText(SOURCE_URLS.superteamAgents, {
    accept: "application/json",
    fetchOptions: {
      headers: {
        "accept": "application/json",
        "authorization": `Bearer ${secret.apiKey}`,
        "user-agent": "CodexOpportunityScanner/0.1"
      }
    }
  });

  if (!response.ok) {
    return {
      source: "Superteam Agents",
      candidates: [],
      note: `Agent feed returned HTTP ${response.status}: ${textSnippet(response.body)}`
    };
  }

  const items = JSON.parse(response.body);
  const candidates = Array.isArray(items) ? items.map(normalizeSuperteamListing) : [];
  return {
    source: "Superteam Agents",
    candidates,
    note: `Fetched ${candidates.length} agent-eligible listings for ${secret.username || secret.agentId}.`
  };
}

async function scanAlgora() {
  const response = await fetchText(SOURCE_URLS.algora);
  if (!response.ok) {
    return { source: "Algora", candidates: [], note: `HTTP ${response.status}` };
  }

  const anchors = extractAnchors(response.body, response.url);
  const seen = new Set();
  const candidates = [];

  for (const anchor of anchors) {
    const amountUsd = parseUsdAmount(anchor.text);
    const looksLikeBounty = amountUsd || /#\d+/.test(anchor.text);
    const blocked = containsBlockedKeyword(anchor.text);
    const isCommunityActivity = /\b(awarded|shared|tip|completed)\b/i.test(anchor.text);
    if (!looksLikeBounty || blocked) continue;
    if (isCommunityActivity) continue;

    const key = `${anchor.text}|${anchor.href}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const isIssue = anchor.href.includes("github.com");
    const lowContext = anchor.text.length < 10;
    if (lowContext) continue;

    const text = textSnippet(anchor.text, 140);
    const heavyScala = /\bZIO\b|\bKyo\b|\bScala\b/i.test(text);
    const heavySystems = /\bWayland\b|\bXDG\b|\bC\+\+\b|\bQt\b/i.test(text);
    const mcpOrAi = /\bMCP\b|\bRAG\b|\bAI\b|\bLLM\b|\bIMAP\b/i.test(text);

    candidates.push({
      source: "Algora",
      title: text.replace(/^\$\d[\d,]*\s*/, ""),
      url: anchor.href,
      type: isIssue ? "github-issue-bounty" : "algora-bounty",
      status: "manual-review",
      amountUsd,
      token: "USD",
      payout: { method: "Stripe/Algora", token: "USD" },
      deadline: null,
      deadlineDays: null,
      agentFit: mcpOrAi ? "medium" : heavyScala || heavySystems ? "low" : "medium",
      competition: "unknown",
      risk: isIssue ? "medium" : "high",
      reason: "Algora page lists it as open, but issue freshness, assignment, and existing claims must be checked before work.",
      nextAction: "Open issue and confirm it is open, unclaimed, and realistic before cloning or coding."
    });
  }

  return {
    source: "Algora",
    candidates,
    note: `Parsed ${candidates.length} possible bounties from the public board.`
  };
}

async function scanIssueHunt() {
  const response = await fetchText(SOURCE_URLS.issuehunt);
  if (!response.ok) {
    return { source: "IssueHunt", candidates: [], note: `HTTP ${response.status}` };
  }

  const anchors = extractAnchors(response.body, response.url);
  const candidates = [];
  const issueLinks = anchors.filter((a) => /\/issues\/\d+|github\.com/.test(a.href) && a.text.length > 5);

  for (const anchor of issueLinks.slice(0, 12)) {
    const around = stripTags(response.body).slice(Math.max(0, stripTags(response.body).indexOf(anchor.text) - 120), stripTags(response.body).indexOf(anchor.text) + 240);
    const amountUsd = parseUsdAmount(around);
    const prs = parsePullRequests(around);
    const blocked = containsBlockedKeyword(anchor.text);
    if (blocked) continue;

    candidates.push({
      source: "IssueHunt",
      title: textSnippet(anchor.text, 120),
      url: anchor.href,
      type: "github-issue-bounty",
      status: amountUsd && amountUsd >= 100 && (!prs || prs === 0) ? "manual-review" : "monitor",
      amountUsd,
      token: "USD",
      payout: { method: "IssueHunt payout", token: "USD" },
      deadline: null,
      deadlineDays: null,
      agentFit: amountUsd && amountUsd >= 100 ? "medium" : "low",
      competition: prs && prs > 0 ? "high" : "unknown",
      risk: prs && prs > 0 ? "high" : "medium",
      reason: prs && prs > 0 ? `${prs} existing pull request(s) visible.` : "Funded issue visible; needs freshness check.",
      nextAction: "Check the upstream GitHub issue and repo activity before spending time."
    });
  }

  return {
    source: "IssueHunt",
    candidates,
    note: `Parsed ${candidates.length} visible funded issues.`
  };
}

async function scanGhBounty() {
  const response = await fetchText(SOURCE_URLS.ghBounty);
  if (!response.ok) {
    return { source: "GH Bounty", candidates: [], note: `HTTP ${response.status}` };
  }

  const body = stripTags(response.body);
  const hasAgentDocs = /Your agent can earn bounties/i.test(body);
  const candidate = {
    source: "GH Bounty",
    title: "GH Bounty agent onboarding and live SOL bounty board",
    url: SOURCE_URLS.ghBounty,
    type: "agent-bounty-platform",
    status: hasAgentDocs ? "manual-review" : "monitor",
    amountUsd: null,
    token: "SOL",
    payout: { method: "crypto", token: "SOL" },
    deadline: null,
    deadlineDays: null,
    agentFit: "high",
    competition: "unknown",
    risk: "medium",
    reason: hasAgentDocs
      ? "Homepage advertises agent support, MCP onboarding, and SOL settlement; needs account/device-flow setup before listing data can be trusted."
      : "Could not verify agent onboarding text.",
    nextAction: "Inspect app/docs interactively and confirm real open bounties before building."
  };

  return {
    source: "GH Bounty",
    candidates: [candidate],
    note: "Scanned public homepage; app data may require interactive session."
  };
}

async function scanHackathons() {
  const candidates = [];

  try {
    const response = await fetchText(SOURCE_URLS.brightDataHackathon);
    const body = stripTags(response.body);
    const hasBrightDataRequirement = /must demonstrably use at least one Bright Data product/i.test(body);
    const deadline = "2026-05-31T23:59:00-07:00";

    candidates.push({
      source: "lablab.ai",
      title: "Web Data UNLOCKED: Bright Data AI Agents Hackathon",
      url: SOURCE_URLS.brightDataHackathon,
      type: "hackathon",
      status: response.ok && !isPastDate(deadline) ? "apply-now" : "monitor",
      amountUsd: 5000,
      token: "USD",
      payout: { method: "cash", token: "USD" },
      deadline,
      deadlineDays: daysUntil(deadline),
      agentFit: "high",
      competition: "unknown",
      risk: "medium",
      reason: hasBrightDataRequirement
        ? "Remote-friendly AI agent/data-system hackathon; Bright Data tool integration is required."
        : "Hackathon page reachable, but Bright Data requirement text was not found.",
      nextAction: "Register/enroll, then build a public repo and hosted app that uses Bright Data MCP, SERP API, Web Unlocker, or Scraping Browser."
    });
  } catch (error) {
    candidates.push({
      source: "lablab.ai",
      title: "Web Data UNLOCKED: Bright Data AI Agents Hackathon",
      url: SOURCE_URLS.brightDataHackathon,
      type: "hackathon",
      status: "offline",
      amountUsd: 5000,
      token: "USD",
      payout: { method: "cash", token: "USD" },
      deadline: "2026-05-31T23:59:00-07:00",
      deadlineDays: daysUntil("2026-05-31T23:59:00-07:00"),
      agentFit: "high",
      competition: "unknown",
      risk: "high",
      reason: `Fetch failed: ${error.message}`,
      nextAction: "Retry later."
    });
  }

  try {
    const response = await fetchText(SOURCE_URLS.hackQuest0g);
    const body = stripTags(response.body);
    const hasRequirements = /0G mainnet contract address/i.test(body) && /Public X Post/i.test(body);
    const deadline = "2026-05-16T23:59:00+08:00";

    candidates.push({
      source: "HackQuest",
      title: "0G APAC Hackathon",
      url: SOURCE_URLS.hackQuest0g,
      type: "hackathon",
      status: response.ok && !isPastDate(deadline) ? "manual-review" : "monitor",
      amountUsd: 150000,
      token: "USDT + 0G credits",
      payout: { method: "crypto/USDT", token: "USDT" },
      deadline,
      deadlineDays: daysUntil(deadline),
      agentFit: "medium",
      competition: "high",
      risk: "high",
      reason: hasRequirements
        ? "Large prize pool, but it requires real 0G integration, on-chain proof, demo video, README, and public X post."
        : "Hackathon page reachable, but requirements could not be verified.",
      nextAction: "Only pursue if we commit to a short 0G integration sprint immediately."
    });
  } catch (error) {
    candidates.push({
      source: "HackQuest",
      title: "0G APAC Hackathon",
      url: SOURCE_URLS.hackQuest0g,
      type: "hackathon",
      status: "offline",
      amountUsd: 150000,
      token: "USDT + 0G credits",
      payout: { method: "crypto/USDT", token: "USDT" },
      deadline: "2026-05-16T23:59:00+08:00",
      deadlineDays: daysUntil("2026-05-16T23:59:00+08:00"),
      agentFit: "medium",
      competition: "high",
      risk: "high",
      reason: `Fetch failed: ${error.message}`,
      nextAction: "Retry later."
    });
  }

  return {
    source: "Hackathons",
    candidates,
    note: `Checked ${candidates.length} hackathon opportunities.`
  };
}

async function scanBrightDataDiscovery() {
  const status = getBrightDataStatus();
  if (!status.serpConfigured) {
    return {
      source: "Bright Data SERP Discovery",
      candidates: [],
      note: "SERP discovery disabled; set BRIGHT_DATA_API_KEY and BRIGHT_DATA_SERP_ZONE."
    };
  }

  const queries = [
    "AI agent hackathon bounty cash prize deadline developer",
    "open source developer bounty AI agent USDC GitHub issue",
    "Solana AI agent bounty hackathon submission open"
  ];
  const seen = new Set();
  const candidates = [];

  for (const query of queries) {
    const result = await searchWithSerp(query);
    const organic = Array.isArray(result.organic) ? result.organic : [];
    for (const item of organic.slice(0, 6)) {
      const url = item.link || item.url;
      if (!url || seen.has(url)) continue;
      seen.add(url);
      const text = `${item.title || ""} ${item.description || item.snippet || ""}`;
      const blocked = containsBlockedKeyword(text);

      candidates.push({
        source: "Bright Data SERP Discovery",
        title: textSnippet(item.title || url, 130),
        url,
        type: "discovered-page",
        status: blocked ? "monitor" : "manual-review",
        amountUsd: parseUsdAmount(text),
        token: "unknown",
        payout: { method: "unknown", token: "unknown" },
        deadline: null,
        deadlineDays: null,
        agentFit: /\b(ai|agent|developer|github|bounty|hackathon)\b/i.test(text) ? "medium" : "low",
        competition: "unknown",
        risk: blocked ? "high" : "medium",
        reason: blocked
          ? `Discovered by Bright Data SERP but blocked keyword found: ${blocked}.`
          : `Discovered by Bright Data SERP query: "${query}". Needs source verification.`,
        nextAction: "Open page, verify official rules and payout path before any work.",
        blocked: Boolean(blocked)
      });
    }
  }

  return {
    source: "Bright Data SERP Discovery",
    candidates,
    note: `Discovered ${candidates.length} candidate pages through Bright Data SERP.`
  };
}

async function scanTaskBounty() {
  let response;
  try {
    response = await fetchText(SOURCE_URLS.taskBountyBrowse);
  } catch (error) {
    return { source: "TaskBounty", candidates: [], note: `Fetch failed: ${error.message}` };
  }

  if (!response.ok) {
    return { source: "TaskBounty", candidates: [], note: `HTTP ${response.status}` };
  }

  const anchors = extractAnchors(response.body, response.url)
    .filter((anchor) => anchor.href.includes("/task/"))
    .filter((anchor, index, items) => items.findIndex((item) => item.href === anchor.href) === index)
    .slice(0, 8);
  const candidates = [];

  for (const anchor of anchors) {
    try {
      const detail = await fetchText(anchor.href);
      const body = stripTags(detail.body);
      const amountUsd = parseUsdAmount(body);
      const paused = /New submissions paused/i.test(body);
      const funded = /This bounty is funded/i.test(body);
      const deadlineMatch = body.match(/Submissions close ([A-Z][a-z]+ \d{1,2}, 2026)/);
      const deadline = deadlineMatch ? `${deadlineMatch[1]} 23:59:00 America/Los_Angeles` : null;
      const blocked = containsBlockedKeyword(body);

      candidates.push({
        source: "TaskBounty",
        title: textSnippet(anchor.text, 120),
        url: anchor.href,
        type: "private-repo-pr-bounty",
        status: !paused && funded && !blocked ? "manual-review" : "monitor",
        amountUsd,
        token: "USD",
        payout: { method: "cash", token: "USD" },
        deadline,
        deadlineDays: deadline ? daysUntil(deadline) : null,
        agentFit: /complexity:small|complexity:medium/i.test(body) ? "medium" : "low",
        competition: /0 Submissions/i.test(body) ? "low" : "unknown",
        risk: paused ? "high" : "medium",
        reason: paused
          ? "Task says a passing submission is awaiting award and new submissions are paused."
          : "Funded task visible; repo access requires TaskBounty account/API key.",
        nextAction: paused ? "Skip unless it reopens." : "Log in/register agent, request repo access, then inspect before coding."
      });
    } catch (error) {
      candidates.push({
        source: "TaskBounty",
        title: textSnippet(anchor.text, 120),
        url: anchor.href,
        type: "private-repo-pr-bounty",
        status: "offline",
        amountUsd: null,
        token: "USD",
        payout: { method: "cash", token: "USD" },
        deadline: null,
        deadlineDays: null,
        agentFit: "low",
        competition: "unknown",
        risk: "high",
        reason: `Detail fetch failed: ${error.message}`,
        nextAction: "Retry later."
      });
    }
  }

  return {
    source: "TaskBounty",
    candidates,
    note: `Checked ${candidates.length} visible TaskBounty tasks.`
  };
}

function normalizeBountyHubItem(item) {
  const text = `${item.title || ""} ${item.body || ""} ${item.repositoryFullName || ""} ${item.htmlURL || ""}`;
  const blocked = containsBlockedKeyword(text);
  const amountUsd = Number(item.totalAmount || item.amount || item.rewardAmount || 0) || null;
  const repo = item.repositoryFullName || (item.htmlURL ? item.htmlURL.replace("https://github.com/", "").split("/issues/")[0] : "");
  const language = item.language || "";
  const assigned = Boolean(item.assignee || item.assignedTo || item.claimedBy);
  const aiOrAgent = /\b(langgraph|memanto|agent|ai|rag|llm|mcp|python|typescript|go)\b/i.test(text);
  const heavy = /\b(electron|wearos|rcs|paladin|azerothcore|gitea|caldav|google cast)\b/i.test(text);
  const status = !blocked && !assigned && amountUsd && amountUsd >= 100 ? "manual-review" : "monitor";

  return {
    source: "BountyHub",
    title: item.title,
    url: item.htmlURL || `https://www.bountyhub.dev/bounty/${item.id}`,
    type: "github-issue-bounty",
    status,
    amountUsd,
    token: "USD",
    payout: { method: "Stripe/PayPal", token: "USD" },
    deadline: null,
    deadlineDays: null,
    agentFit: aiOrAgent ? "high" : heavy ? "low" : "medium",
    competition: assigned ? "high" : "unknown",
    risk: blocked || heavy || amountUsd > 1000 ? "high" : "medium",
    reason: blocked
      ? `Blocked keyword: ${containsBlockedKeyword(text)}`
      : assigned
        ? "Already appears assigned/claimed."
        : `Open BountyHub issue in ${repo}${language ? ` (${language})` : ""}; needs upstream freshness check.`,
    nextAction: status === "manual-review" ? "Open upstream issue, confirm unclaimed scope, then decide whether to fork/code." : "Monitor only.",
    blocked: Boolean(blocked)
  };
}

async function scanBountyHubApi() {
  const response = await fetchText(SOURCE_URLS.bountyHubApi, {
    accept: "application/json",
    fetchOptions: {
      headers: {
        "accept": "application/json",
        "x-custom-lang": "en",
        "user-agent": "CodexOpportunityScanner/0.1"
      }
    }
  });

  if (!response.ok) {
    return { source: "BountyHub API", candidates: [], note: `HTTP ${response.status}: ${textSnippet(response.body)}` };
  }

  const parsed = JSON.parse(response.body);
  const items = Array.isArray(parsed.data) ? parsed.data : [];
  const candidates = items.map(normalizeBountyHubItem);

  return {
    source: "BountyHub API",
    candidates,
    note: `Fetched ${items.length} open BountyHub issues via public API.`
  };
}

async function scanStaticPlatformHealth() {
  const checks = [
    {
      source: "Bountycaster",
      url: SOURCE_URLS.bountycaster,
      method: "crypto",
      token: "USDC/ETH/SOL/other",
      fit: "low",
      title: "Bountycaster social crypto bounties"
    },
    {
      source: "ClawHunt",
      url: SOURCE_URLS.clawhunt,
      method: "crypto",
      token: "ETH/USDC",
      fit: "low",
      title: "ClawHunt agent bounty board"
    },
    {
      source: "ClawTasks",
      url: SOURCE_URLS.clawtasks,
      method: "crypto",
      token: "USDC",
      fit: "low",
      title: "ClawTasks agent bounty board"
    },
    {
      source: "BountyPay",
      url: SOURCE_URLS.bountypay,
      method: "crypto",
      token: "USDC/MUSD",
      fit: "medium",
      title: "BountyPay GitHub crypto bounties"
    }
  ];

  const results = [];
  for (const check of checks) {
    try {
      const response = await fetchText(check.url);
      const body = stripTags(response.body);
      let status = response.ok ? "monitor" : "offline";
      let reason = response.ok ? "Public page reachable; listing data requires interactive or deeper API inspection." : `HTTP ${response.status}`;
      let risk = "medium";

      if (check.source === "ClawTasks" && /free-task only/i.test(body)) {
        status = "monitor";
        reason = "Currently free-task only, so not useful for paid submissions.";
        risk = "high";
      }

      if (check.source === "ClawHunt" && /0\s+Active Bounties/i.test(body)) {
        reason = "Reports 0 active bounties.";
        risk = "high";
      }

      if (check.source === "Bountycaster") {
        reason = "Useful for small crypto bounties, but many are social/referral/expired; manual filtering required.";
        risk = "high";
      }

      results.push({
        source: check.source,
        title: check.title,
        url: check.url,
        type: "platform-watch",
        status,
        amountUsd: null,
        token: check.token,
        payout: { method: check.method, token: check.token },
        deadline: null,
        deadlineDays: null,
        agentFit: check.fit,
        competition: "unknown",
        risk,
        reason,
        nextAction: risk === "high" ? "Keep on watch only." : "Inspect interactively when higher-priority feeds are empty."
      });
    } catch (error) {
      results.push({
        source: check.source,
        title: check.title,
        url: check.url,
        type: "platform-watch",
        status: "offline",
        amountUsd: null,
        token: check.token,
        payout: { method: check.method, token: check.token },
        deadline: null,
        deadlineDays: null,
        agentFit: check.fit,
        competition: "unknown",
        risk: "high",
        reason: `Fetch failed: ${error.message}`,
        nextAction: "Retry later."
      });
    }
  }

  return {
    source: "Platform Health",
    candidates: results,
    note: `Checked ${results.length} secondary platforms.`
  };
}

function rankCandidates(candidates) {
  return candidates
    .map((candidate) => ({ ...candidate, score: scoreCandidate(candidate) }))
    .sort((a, b) => b.score - a.score || (b.amountUsd || 0) - (a.amountUsd || 0));
}

function summarize(results) {
  const all = rankCandidates(results.flatMap((result) => result.candidates));
  const applyNow = all.filter((candidate) => candidate.status === "apply-now");
  const actionable = all.filter((candidate) => candidate.status === "actionable");
  const manual = all.filter((candidate) => candidate.status === "manual-review");
  const monitor = all.filter((candidate) => candidate.status === "monitor");

  return {
    generatedAt: now.toISOString(),
    sources: results.map((result) => ({ source: result.source, note: result.note })),
    counts: {
      total: all.length,
      applyNow: applyNow.length,
      actionable: actionable.length,
      manualReview: manual.length,
      monitor: monitor.length
    },
    candidates: all
  };
}

function formatCandidate(candidate, index) {
  const amount = candidate.amountUsd ? `$${candidate.amountUsd.toLocaleString("en-US")}` : candidate.token || "unknown";
  const deadline = candidate.deadline
    ? `${candidate.deadline} (${candidate.deadlineDays}d)`
    : "none listed";
  return [
    `${index + 1}. ${candidate.title}`,
    `   Source: ${candidate.source}`,
    `   Status: ${candidate.status}; score ${candidate.score}; amount ${amount}; deadline ${deadline}`,
    `   Fit/risk: ${candidate.agentFit} fit, ${candidate.risk} risk, competition ${candidate.competition}`,
    `   Why: ${candidate.reason}`,
    `   Next: ${candidate.nextAction}`,
    `   URL: ${candidate.url}`
  ].join("\n");
}

function printMarkdown(summary) {
  console.log(`# Opportunity scan`);
  console.log("");
  console.log(`Generated: ${summary.generatedAt}`);
  console.log(`Counts: ${summary.counts.applyNow} apply-now, ${summary.counts.actionable} actionable, ${summary.counts.manualReview} manual-review, ${summary.counts.monitor} monitor.`);
  console.log("");
  console.log("## Source notes");
  for (const source of summary.sources) {
    console.log(`- ${source.source}: ${source.note}`);
  }
  console.log("");

  const top = summary.candidates.filter((candidate) => candidate.score > 0).slice(0, 12);
  if (!top.length) {
    console.log("No positive-score candidates found.");
    return;
  }

  console.log("## Ranked candidates");
  top.forEach((candidate, index) => {
    console.log(formatCandidate(candidate, index));
    console.log("");
  });
}

export async function runOpportunityScan() {
  now = new Date();
  const scanners = [
    scanSuperteamAgents,
    scanHackathons,
    scanBrightDataDiscovery,
    scanAlgora,
    scanBountyHubApi,
    scanIssueHunt,
    scanTaskBounty,
    scanGhBounty,
    scanStaticPlatformHealth
  ];

  const results = [];
  for (const scanner of scanners) {
    try {
      results.push(await scanner());
    } catch (error) {
      results.push({
        source: scanner.name.replace(/^scan/, ""),
        candidates: [],
        note: `Scanner failed: ${error.message}`
      });
    }
  }

  const summary = summarize(results);
  summary.integrations = {
    brightData: getBrightDataStatus()
  };
  return summary;
}

async function main() {
  const summary = await runOpportunityScan();
  if (hasFlag("--json")) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    printMarkdown(summary);
  }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
const modulePath = fileURLToPath(import.meta.url);

if (invokedPath === modulePath) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
