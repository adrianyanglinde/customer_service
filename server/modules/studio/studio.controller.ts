import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  Query,
  HttpCode,
} from "@nestjs/common";
import { StudioService } from "./studio.service.js";
import { generationRequest } from "./dto/studio.dto.js";
import { z } from "zod";
@Controller("api")
export class StudioController {
  constructor(private readonly studio: StudioService) {}
  @Get("config") config() {
    return this.studio.config();
  }
  @Get("history") history(@Query("scene") scene?: string) {
    z.literal("analytics").default("analytics").parse(scene);
    return this.studio.history();
  }
  @Get("history/:id") restore(@Param("id") id: string) {
    return this.studio.restore(id);
  }
  @Post("generate")
  @HttpCode(200)
  generate(@Body() body: unknown) {
    return this.studio.generate(generationRequest.parse(body));
  }
}
