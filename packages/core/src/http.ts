import { Prisma } from "@route66/db";
import { ERROR_HTTP_STATUS, type ApiError } from "@route66/shared";
import { ZodError } from "zod";
import { isAppError } from "./errors.ts";

export type ErrorResponse = { status: number; body: ApiError; expected: boolean };

/**
 * Maps any thrown value to the API error envelope. `expected` is false for
 * bugs/outages (logged as errors, generic message to the client).
 */
export function toErrorResponse(error: unknown): ErrorResponse {
  if (isAppError(error)) {
    return {
      status: ERROR_HTTP_STATUS[error.code],
      expected: error.code !== "PROVIDER_ERROR",
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined && { details: error.details }),
        },
      },
    };
  }

  if (error instanceof ZodError) {
    return {
      status: 400,
      expected: true,
      body: {
        error: {
          code: "VALIDATION",
          message: "Invalid request",
          details: error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      },
    };
  }

  // Safety net for constraint errors a service did not translate itself.
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") {
      return {
        status: 404,
        expected: true,
        body: { error: { code: "NOT_FOUND", message: "Resource not found" } },
      };
    }
    if (error.code === "P2002") {
      return {
        status: 409,
        expected: true,
        body: { error: { code: "CONFLICT", message: "A record with these values already exists" } },
      };
    }
  }

  return {
    status: 500,
    expected: false,
    body: { error: { code: "INTERNAL", message: "Something went wrong. Please try again." } },
  };
}
