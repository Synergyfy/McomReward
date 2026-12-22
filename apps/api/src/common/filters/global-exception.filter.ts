import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Response } from "express";

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse: any =
      exception instanceof HttpException ? exception.getResponse() : null;
    const responseBody =
      exceptionResponse && typeof exceptionResponse === "object"
        ? exceptionResponse
        : null;

    const message =
      (responseBody ? responseBody.message : exceptionResponse) ||
      exception.message ||
      "Internal server error";

    const code =
      (responseBody ? responseBody.code : null) ||
      (exception as any).code ||
      null;

    const details = responseBody ? responseBody.details : undefined;

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `Unhandled Exception: ${exception.message}`,
        exception.stack,
      );
    }

    response.status(status).json({
      success: false,
      message,
      code,
      ...(details !== undefined ? { details } : {}),
      timestamp: new Date().toISOString(),
    });
  }
}
