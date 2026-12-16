import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import ApiError from "../utils/ApiError";
import logger from "../utils/logger";
import env from "../config/env";

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Global error handler – always answers with JSON (never HTML) so the client
 * can render a friendly message instead of a browser error page.
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  // Express requires the 4-arg signature to be recognised as an error handler
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
) {
  let statusCode = 500;
  let message = "Something went wrong on our end";

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = Object.values(error.errors)
      .map((e) => e.message)
      .join(", ");
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = "Invalid value supplied for a field";
  } else if (error instanceof Error) {
    // CORS rejections and other operational errors surface their own message.
    message = error.message;
    statusCode = /CORS/i.test(error.message) ? 403 : 500;
  }

  if (statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} → ${statusCode}`, error);
  } else {
    logger.warn(`${req.method} ${req.originalUrl} → ${statusCode}: ${message}`);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(env.isProduction ? {} : { stack: error instanceof Error ? error.stack : undefined }),
  });
}

export default errorHandler;
