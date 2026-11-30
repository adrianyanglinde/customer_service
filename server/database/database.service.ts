import { Injectable, type OnApplicationShutdown } from "@nestjs/common";
import { db } from "./data.js";
import type { SQLInputValue } from "node:sqlite";

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  // SQLite is schemaless at the driver boundary; services own the row shapes.
  get<T = Record<string, any>>(
    sql: string,
    ...parameters: SQLInputValue[]
  ): T | undefined {
    return db.prepare(sql).get(...parameters) as T | undefined;
  }
  all<T = Record<string, any>>(
    sql: string,
    ...parameters: SQLInputValue[]
  ): T[] {
    return db.prepare(sql).all(...parameters) as T[];
  }
  run(sql: string, ...parameters: SQLInputValue[]) {
    return db.prepare(sql).run(...parameters);
  }
  onApplicationShutdown() {
    db.close();
  }
}
