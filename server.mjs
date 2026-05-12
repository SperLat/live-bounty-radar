import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getBrightDataStatus } from "./src/scanner/bright-data.mjs";
import { runOpportunityScan } from "./src/scanner/scan.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCANNER_DIR = path.join(__dirname, "src", "scanner");
const PORT = Number(process.env.PORT || 4317);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

async function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");
  try {
    const raw = await fs.readFile(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (!match) continue;
      const [, key, value] = match;
      if (process.env[key]) continue;
      process.env[key] = value.replace(/^["']|["']$/g, "");
    }
  } catch {
    // .env is optional; shell environment variables work as well.
  }
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

function sendMarkdown(response, status, markdown, filename) {
  response.writeHead(status, {
    "content-type": "text/markdown; charset=utf-8",
    "content-disposition": `attachment; filename="${filename}"`,
    "cache-control": "no-store"
  });
  response.end(markdown);
}

function formatMoney(value, token) {
  if (!value) return token || "unknown";
  return `$${Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function formatCandidate(candidate, index) {
  return [
    `${index + 1}. ${candidate.title}`,
    `   - Source: ${candidate.source}`,
    `   - Status: ${candidate.status}`,
    `   - Score: ${candidate.score}`,
    `   - Payout: ${formatMoney(candidate.amountUsd, candidate.token)}`,
    `   - Deadline: ${candidate.deadline || "none listed"}`,
    `   - Fit/Risk: ${candidate.agentFit} fit, ${candidate.risk} risk`,
    `   - Reason: ${candidate.reason}`,
    `   - Next safe action: ${candidate.nextAction}`,
    `   - URL: ${candidate.url}`
  ].join("\n");
}

async function buildSubmissionPacket() {
  const [scan, applicationDraft, buildPlan] = await Promise.all([
    runOpportunityScan(),
    fs.readFile(path.join(__dirname, "APPLICATION_DRAFT.md"), "utf8"),
    fs.readFile(path.join(__dirname, "BUILD_PLAN.md"), "utf8")
  ]);
  const top = scan.candidates.slice(0, 8);
  const brightData = scan.integrations?.brightData || getBrightDataStatus();

  return [
    "# Live Bounty Radar Submission Packet",
    "",
    `Generated: ${scan.generatedAt}`,
    "",
    "## Current Scan Summary",
    "",
    `- Apply now: ${scan.counts.applyNow}`,
    `- Ready: ${scan.counts.actionable}`,
    `- Manual review: ${scan.counts.manualReview}`,
    `- Watch: ${scan.counts.monitor}`,
    `- Total candidates: ${scan.counts.total}`,
    "",
    "## Bright Data Integration",
    "",
    `- Configured: ${brightData.configured ? "yes" : "no"}`,
    `- Mode: ${brightData.mode}`,
    `- Web Unlocker: ${brightData.webUnlockerConfigured ? "configured" : "not configured"}`,
    `- SERP: ${brightData.serpConfigured ? "configured" : "not configured"}`,
    `- Endpoint: ${brightData.endpoint}`,
    "",
    "## Ranked Candidates",
    "",
    top.map(formatCandidate).join("\n\n"),
    "",
    "## Source Notes",
    "",
    scan.sources.map((item) => `- ${item.source}: ${item.note}`).join("\n"),
    "",
    "---",
    "",
    applicationDraft.trim(),
    "",
    "---",
    "",
    buildPlan.trim(),
    ""
  ].join("\n");
}

async function serveStatic(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  const requestedPath = path.resolve(__dirname, `.${pathname}`);

  if (!requestedPath.startsWith(__dirname)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  try {
    const content = await fs.readFile(requestedPath);
    response.writeHead(200, {
      "content-type": MIME_TYPES[path.extname(requestedPath)] || "application/octet-stream",
      "cache-control": "no-store"
    });
    response.end(content);
  } catch {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === "/api/status") {
    sendJson(response, 200, {
      app: "Live Bounty Radar",
      scannerDir: SCANNER_DIR,
      brightData: getBrightDataStatus(),
      brightDataConfigured: getBrightDataStatus().configured,
      generatedAt: new Date().toISOString()
    });
    return;
  }

  if (url.pathname === "/api/scan") {
    try {
      const scan = await runOpportunityScan();
      sendJson(response, 200, scan);
    } catch (error) {
      sendJson(response, 500, {
        error: error.message,
        generatedAt: new Date().toISOString()
      });
    }
    return;
  }

  if (url.pathname === "/api/submission-packet") {
    try {
      const packet = await buildSubmissionPacket();
      sendMarkdown(response, 200, packet, "live-bounty-radar-submission-packet.md");
    } catch (error) {
      sendJson(response, 500, {
        error: error.message,
        generatedAt: new Date().toISOString()
      });
    }
    return;
  }

  await serveStatic(request, response);
});

await loadEnvFile();

server.listen(PORT, () => {
  console.log(`Live Bounty Radar running at http://localhost:${PORT}`);
});
