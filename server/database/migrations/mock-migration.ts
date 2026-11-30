import { mpMockReference, mockAliases } from "../../../shared/mpMock.js";
export function applyMockReference(db: any) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS analytics_fixture_versions(version TEXT PRIMARY KEY,applied TEXT)",
  );
  if (
    db
      .prepare("SELECT version FROM analytics_fixture_versions WHERE version=?")
      .get(mpMockReference.version)
  )
    return;
  db.exec("BEGIN");
  try {
    for (const table of ["analytics_sessions_v2", "analytics_work_v2"]) {
      for (const field of ["project", "game", "category"])
        for (const [from, to] of Object.entries(
          mockAliases[field as keyof typeof mockAliases],
        ))
          db.prepare(`UPDATE ${table} SET ${field}=? WHERE ${field}=?`).run(
            to,
            from,
          );
    }
    // Only transform this application's seeded analytics tables. Snapshot history,
    // FAQ answers, legacy work orders and user configuration are left untouched.
    db.exec(`UPDATE analytics_sessions_v2 SET messages=CASE WHEN outcome='connected' THEN CASE WHEN id%72<19 THEN 5+id%28 ELSE 1+id%4 END ELSE 0 END;
    UPDATE analytics_sessions_v2 SET rating=CASE WHEN rating=0 THEN 0 WHEN id%15<2 THEN 1 WHEN id%15<3 THEN 2 WHEN id%15<7 THEN 3 WHEN id%15<10 THEN 4 ELSE 5 END;`);
    const faq = [
      "功能异常如何排查",
      "付费,退款,充值",
      "闪退卡死如何处理",
      "封禁申诉说明",
      "活动异常与奖励领取",
    ];
    for (const [i, category] of mpMockReference.categories.entries())
      db.prepare("UPDATE analytics_sessions_v2 SET faq=? WHERE category=?").run(
        faq[i],
        category,
      );
    db.prepare("INSERT INTO analytics_fixture_versions VALUES(?,?)").run(
      mpMockReference.version,
      new Date().toISOString(),
    );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
