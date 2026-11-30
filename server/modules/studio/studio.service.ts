import { protocolRules } from "../../../shared/protocolRules.js";
import { Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { analytics } from "../../database/data.js";
import { generate } from "../../generation/generate.js";
import { filterOptions, analyticsViews } from "../../../shared/analytics.js";
import { modelConfig } from "../../generation/model.js";
import { DatabaseService } from "../../database/database.service.js";
import type { GenerateDto } from "./dto/studio.dto.js";
@Injectable()
export class StudioService {
  constructor(private readonly database: DatabaseService) {}
  config() {
    return {
      configured: !!modelConfig().apiKey,
      model: modelConfig().model,
      storage: "SQLite",
      components: new Set(
        Object.values(protocolRules.scenes).flatMap(
          (scene) => scene.components,
        ),
      ).size,
      filterOptions,
      analyticsViews,
    };
  }
  history() {
    return this.database.all(
      "SELECT id,scene,prompt,created FROM generations WHERE scene=? ORDER BY created DESC LIMIT 20",
      "analytics",
    );
  }
  restore(id: string) {
    const row = this.database.get(
      "SELECT payload FROM generations WHERE id=? AND scene IN ('analytics','faq')",
      id,
    );
    if (!row) throw new NotFoundException("记录不存在");
    return JSON.parse(row.payload);
  }
  async generate(input: GenerateDto) {
    const context = analytics(input.filters || {});
    const result = await generate(
      input.scene,
      input.prompt,
      context,
      input.mode,
    );
    const payload = {
      id: randomUUID(),
      scene: input.scene,
      prompt: input.prompt,
      context,
      ...result,
      created: new Date().toISOString(),
    };
    this.database.run(
      "INSERT INTO generations VALUES(?,?,?,?,?)",
      payload.id,
      input.scene,
      input.prompt,
      JSON.stringify(payload),
      payload.created,
    );
    return payload;
  }
}
