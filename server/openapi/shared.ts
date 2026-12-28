import { z } from "zod";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { CURRENCIES } from "@/lib/currency";
import { UserRole } from "@/lib/generated/prisma/enums";

type Schema = Record<string, unknown> | boolean;

type Parameter = {
  name: string;
  in: "query" | "path";
  required?: boolean;
  description?: string;
  schema: Schema;
};

type ApiResponse = {
  description: string;
  content?: Record<string, { schema: Schema }>;
  headers?: Record<string, { description: string; schema: Schema }>;
};

type Operation = {
  operationId: string;
  servers?: { url: string }[];
  summary: string;
  tags: string[];
  description?: string;
  parameters?: Parameter[];
  requestBody?: {
    description?: string;
    required: true;
    content: Record<string, { schema: Schema }>;
  };
  security?: Record<string, string[]>[];
  responses: Record<string, ApiResponse>;
};

export type Paths = Record<string, Partial<Record<"get" | "post" | "patch" | "delete", Operation>>>;

export const string = { type: "string" };
export const email = { ...string, format: "email" };
export const integer = { type: "integer" };
export const boolean = { type: "boolean" };
export const binary = { ...string, format: "binary" };
export const dateTime = { ...string, format: "date-time" };

export function nullable(schema: Schema) {
  return { anyOf: [schema, { type: "null" }] };
}

export function object(properties: Record<string, Schema>) {
  return { type: "object", properties, required: Object.keys(properties) };
}

export function schemaRef(name: string) {
  return { $ref: `#/components/schemas/${name}` };
}

function inputSchema(schema: z.ZodType) {
  const { $schema, ...input } = z.toJSONSchema(schema, { io: "input" });
  return input;
}

/** For bodies that are a union rather than a plain object. */
export function unionBody(schema: z.ZodType) {
  return { required: true as const, content: { "application/json": { schema: inputSchema(schema) } } };
}

export function jsonBody(schema: z.ZodObject, overrides?: Record<string, Record<string, unknown>>) {
  const input = inputSchema(schema);
  const properties = Object.fromEntries(
    Object.entries(input.properties ?? {}).map(([name, value]) => [
      name,
      typeof value === "boolean"
        ? value
        : { ...value, ...(name === "email" && { format: "email" }), ...overrides?.[name] },
    ]),
  );
  return { required: true as const, content: { "application/json": { schema: { ...input, properties } } } };
}

export function queryParameters(schema: z.ZodObject, fields: Record<string, string>): Parameter[] {
  const properties = inputSchema(schema).properties!;
  return Object.entries(fields).map(([name, description]) => ({
    name,
    in: "query",
    description,
    schema: properties[name],
  }));
}

export function idParameter(schema: z.ZodObject): Parameter[] {
  return [{ name: "id", in: "path", required: true, schema: inputSchema(schema).properties!.id }];
}

export function content(mediaType: string, schema: Schema, description: string): ApiResponse {
  return { description, content: { [mediaType]: { schema } } };
}

export function data(schema: Schema, description: string): ApiResponse {
  return content("application/json", object({ data: schema }), description);
}

export function sessionResponse(description: string): ApiResponse {
  return {
    ...data(schemaRef("Session"), description),
    headers: {
      "Set-Cookie": { description: `Sets the HttpOnly ${SESSION_COOKIE} cookie.`, schema: string },
    },
  };
}

export const signedIn = [{ sessionCookie: [] }];
export const optionalSession = [{}, ...signedIn];
export const noContent = { description: "Completed with no response body." };

const errorDescriptions = {
  400: "Invalid request.",
  401: "Authentication required or credentials invalid.",
  403: "Access denied or origin rejected.",
  404: "Resource not found.",
  409: "The request conflicts with the current state.",
  413: "Request body exceeds the upload limit.",
  429: "Too many requests. Check error.details.retryAfterSeconds when present.",
  500: "Unexpected server error.",
  502: "Payment gateway request failed.",
  503: "An upstream service is unavailable.",
};

export function errors(...statuses: (keyof typeof errorDescriptions)[]) {
  return Object.fromEntries(
    statuses.map((status) => [status, content("application/json", schemaRef("Error"), errorDescriptions[status])]),
  );
}

export function document(
  title: string,
  description: string,
  tags: string[],
  paths: Paths,
  schemas: Record<string, Schema> = {},
) {
  return {
    openapi: "3.1.0",
    info: { title, description, version: "1.0.0" },
    servers: [{ url: "/", description: "Current host" }],
    tags: tags.map((name) => ({ name })),
    paths,
    components: {
      securitySchemes: {
        sessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: SESSION_COOKIE,
          description: "Swagger uses the browser's existing session on this host. Sign in on this host before trying authenticated operations.",
        },
      },
      schemas: {
        Error: object({
          error: {
            ...object({ code: string, message: string, details: {} }),
            required: ["code", "message"],
          },
        }),
        Session: object({ user: schemaRef("User"), expiresAt: dateTime }),
        User: object({
          id: string,
          email,
          emailVerified: boolean,
          name: nullable(string),
          firstName: nullable(string),
          lastName: nullable(string),
          phoneNumber: nullable(string),
          image: nullable({ ...string, format: "uri-reference" }),
          role: { ...string, enum: Object.values(UserRole) },
          locale: string,
          preferredCurrency: { ...string, enum: [...CURRENCIES] },
          createdAt: dateTime,
        }),
        ...schemas,
      },
    },
  };
}
