import type { ErrorCode } from "@route66/shared";

export type { ErrorCode };

/**
 * The only error type services throw on purpose. The API maps `code` to an
 * HTTP status; `message` is safe to show to the client; `details` is optional
 * structured context (e.g. which field failed).
 */
export class AppError extends Error {
  override name = "AppError";

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
    options?: { cause?: unknown },
  ) {
    super(message, options);
  }

  static notFound(what: string, details?: unknown) {
    return new AppError("NOT_FOUND", `${what} not found`, details);
  }

  static validation(message: string, details?: unknown) {
    return new AppError("VALIDATION", message, details);
  }

  static conflict(message: string, details?: unknown) {
    return new AppError("CONFLICT", message, details);
  }

  static unauthorized(message = "Authentication required") {
    return new AppError("UNAUTHORIZED", message);
  }

  static forbidden(message = "You do not have access to this resource") {
    return new AppError("FORBIDDEN", message);
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
