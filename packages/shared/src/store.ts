import fs from "node:fs";
import path from "node:path";
import { INITIAL_DB } from "./data";
import type { KwalityDatabase } from "./types";

function resolveDbPath(): string {
  // Walk up to find the monorepo root (contains pnpm-workspace.yaml)
  let current = process.cwd();
  for (let i = 0; i < 5; i++) {
    if (fs.existsSync(path.join(current, "pnpm-workspace.yaml"))) {
      return path.join(current, "data", "kwality-db.json");
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.join(process.cwd(), "data", "kwality-db.json");
}

export function readDatabase(): KwalityDatabase {
  const dbPath = resolveDbPath();
  if (!fs.existsSync(dbPath)) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.writeFileSync(dbPath, JSON.stringify(INITIAL_DB, null, 2), "utf8");
    return structuredClone(INITIAL_DB);
  }
  try {
    const raw = fs.readFileSync(dbPath, "utf8");
    return JSON.parse(raw) as KwalityDatabase;
  } catch {
    return structuredClone(INITIAL_DB);
  }
}

export function writeDatabase(data: KwalityDatabase): void {
  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), "utf8");
}
