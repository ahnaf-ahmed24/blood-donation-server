/**
 * Normalised error type. Every controller throws ApiError so the global
 * error handler can answer with a consistent `{ success, message, ... }` body
 * instead of leaking stack traces or Express default pages (no 504/500 HTML).
 */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(statusCode: number, message: string, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, ApiError.prototype);
    Error.captureStackTrace?.(this, this.constructor);
  }

  static badRequest(message = "Bad request") {
    return new ApiError(400, message);
  }

  static unauthorized(message = "Unauthorized") {
    return new ApiError(401, message);
  }

  static forbidden(message = "You do not have permission to perform this action") {
    return new ApiError(403, message);
  }

  static notFound(message = "Resource not found") {
    return new ApiError(404, message);
  }

  static conflict(message = "Resource already exists") {
    return new ApiError(409, message);
  }

  static tooMany(message = "Too many requests, please try again later") {
    return new ApiError(429, message);
  }

  static internal(message = "Something went wrong on our end") {
    return new ApiError(500, message, false);
  }
}

export default ApiError;
