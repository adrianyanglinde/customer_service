import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from "@nestjs/common";
import type { Response } from "express";
import { z } from "zod";
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(error: any, host: ArgumentsHost) {
    const status =
      error instanceof z.ZodError
        ? 400
        : error instanceof HttpException
          ? error.getStatus()
          : error.status || 500;
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(status)
      .json({
        error:
          error instanceof z.ZodError
            ? "请求参数无效"
            : error.name === "AbortError"
              ? "模型请求超时，请稍后重试"
              : error.message || "服务异常",
      });
  }
}
