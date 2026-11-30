import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { z } from "zod";
import { DatabaseService } from "../../database/database.service.js";
import { db } from "../../database/data.js";
import { initializeFaq, askFaq, faqTool } from "./faq.engine.js";
import { askRequest, toolRequest, feedbackRequest } from "./dto/faq.dto.js";
@Injectable()
export class FaqService {
  constructor(private readonly database: DatabaseService) {
    initializeFaq(db);
  }
  ask(input: z.infer<typeof askRequest>) {
    return askFaq(db, input);
  }
  threads() {
    return this.database.all(
      "SELECT t.id,t.title,t.created,COUNT(q.id) AS turns FROM faq_threads t LEFT JOIN faq_turns q ON q.thread_id=t.id GROUP BY t.id ORDER BY MAX(q.created) DESC LIMIT 20",
    );
  }
  thread(id: string) {
    const thread = this.database.get(
      "SELECT * FROM faq_threads WHERE id=?",
      id,
    );
    if (!thread) throw new NotFoundException("问答会话不存在");
    const rows = this.database
      .all(
        "SELECT g.payload,f.solved FROM faq_turns t JOIN generations g ON g.id=t.generation_id LEFT JOIN faq_feedback f ON f.generation_id=g.id WHERE t.thread_id=? ORDER BY t.rowid DESC LIMIT 30",
        id,
      )
      .reverse();
    return {
      thread,
      turns: rows.map((row) => ({
        ...JSON.parse(row.payload),
        feedbackSolved: row.solved === null ? undefined : !!row.solved,
      })),
    };
  }
  tool(input: z.infer<typeof toolRequest>) {
    const row = this.database.get(
      "SELECT payload FROM generations WHERE id=? AND scene=?",
      input.generationId,
      "faq",
    );
    if (!row) throw new NotFoundException("当前FAQ回答不存在");
    if (!JSON.parse(row.payload).context.allowedActions.includes(input.action))
      throw new BadRequestException("当前问题不支持此查询");
    return faqTool(input.action, input.value);
  }
  feedback(input: z.infer<typeof feedbackRequest>) {
    if (
      !this.database.get(
        "SELECT id FROM generations WHERE id=? AND scene=?",
        input.generationId,
        "faq",
      )
    )
      throw new NotFoundException("回答不存在");
    this.database.run(
      "INSERT INTO faq_feedback VALUES(?,?,?) ON CONFLICT(generation_id) DO UPDATE SET solved=excluded.solved,updated=excluded.updated",
      input.generationId,
      input.solved ? 1 : 0,
      new Date().toISOString(),
    );
    return { ok: true };
  }
}
