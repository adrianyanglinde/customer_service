import { applyMockReference } from "./migrations/mock-migration.js";
import {
  initializeAnalytics,
  analyticsFor,
} from "../modules/analytics/analytics.query.js";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
mkdirSync(resolve("data"), { recursive: true });
export const db = new DatabaseSync(resolve("data/studio.sqlite"));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS generations(id TEXT PRIMARY KEY,scene TEXT,prompt TEXT,payload TEXT,created TEXT);`);
initializeAnalytics(db);
applyMockReference(db);

export function analytics(filters: any = {}) {
  return analyticsFor(db, filters);
}
