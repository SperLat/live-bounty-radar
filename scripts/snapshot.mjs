import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runOpportunityScan } from "../src/scanner/scan.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(path.resolve(__dirname, ".."), "snapshots");

await fs.mkdir(OUT_DIR, { recursive: true });
const parsed = await runOpportunityScan();
const file = path.join(OUT_DIR, `scan-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
await fs.writeFile(file, JSON.stringify(parsed, null, 2));
console.log(file);
