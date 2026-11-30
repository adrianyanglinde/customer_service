import { Body, Controller, Get, Post, Param, HttpCode } from "@nestjs/common";
import { FaqService } from "./faq.service.js";
import { askRequest, toolRequest, feedbackRequest } from "./dto/faq.dto.js";
@Controller("api/faq")
export class FaqController {
  constructor(private readonly faq: FaqService) {}
  @Post("ask") @HttpCode(200) ask(@Body() body: unknown) {
    return this.faq.ask(askRequest.parse(body));
  }
  @Get("threads") threads() {
    return this.faq.threads();
  }
  @Get("threads/:id") thread(@Param("id") id: string) {
    return this.faq.thread(id);
  }
  @Post("tools") @HttpCode(200) tool(@Body() body: unknown) {
    return this.faq.tool(toolRequest.parse(body));
  }
  @Post("feedback") @HttpCode(200) feedback(@Body() body: unknown) {
    return this.faq.feedback(feedbackRequest.parse(body));
  }
}
