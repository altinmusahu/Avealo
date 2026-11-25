import { PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_TYPES } from "@/lib/profile-photo";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signUpSchema,
  verifyEmailSchema,
} from "@/server/modules/auth/auth.schema";
import { orderIdParams } from "@/server/modules/orders/orders.schema";
import { contactSchema } from "@/server/modules/support/support.schema";
import {
  listUsersQuery,
  updateProfileSchema,
  updateUserSchema,
  userIdParams,
} from "@/server/modules/users/user.schema";
import {
  binary,
  content,
  data,
  dateTime,
  email,
  errors,
  idParameter,
  integer,
  jsonBody,
  noContent,
  nullable,
  object,
  optionalSession,
  queryParameters,
  schemaRef,
  sessionResponse,
  signedIn,
  string,
  type Paths,
} from "./shared";

const auth = ["Authentication"];
const profile = ["Profile"];
const photos = ["Profile photo"];
const users = ["Staff user management"];
const support = ["Support"];
const orders = ["Orders"];
const user = schemaRef("User");
const sent = object({ sent: { const: true, type: "boolean" } });
const password = { format: "password" };
const enabledFlag = { ...string, enum: ["1"] };
const googleUnavailable = content("text/plain", string, "Google sign-in is unavailable.");

function redirect(description: string) {
  return {
    description,
    headers: {
      Location: { description: "Browser redirect destination.", schema: { ...string, format: "uri" } },
    },
  };
}

export const customerPaths: Paths = {
  "/api/auth/sign-up/": {
    post: {
      operationId: "signUp",
      summary: "Create an account",
      description: "Creates a session and attempts to email a six-digit verification code. Use the resend endpoint if the code does not arrive.",
      tags: auth,
      requestBody: jsonBody(signUpSchema, { password }),
      responses: { 201: sessionResponse("Account created."), ...errors(400, 403, 409, 500) },
    },
  },
  "/api/auth/login/": {
    post: {
      operationId: "login",
      summary: "Sign in with email and password",
      tags: auth,
      requestBody: jsonBody(loginSchema, { password }),
      responses: { 200: sessionResponse("Signed in."), ...errors(400, 401, 403, 500) },
    },
  },
  "/api/auth/session/": {
    get: {
      operationId: "getSession",
      summary: "Get the current session",
      tags: auth,
      security: signedIn,
      responses: { 200: data(schemaRef("Session"), "Current user and session expiry."), ...errors(401, 500) },
    },
  },
  "/api/auth/logout/": {
    post: {
      operationId: "logout",
      summary: "Sign out",
      description: "Revokes the current session when present and clears the session cookie.",
      tags: auth,
      security: optionalSession,
      responses: { 204: noContent, ...errors(403, 500) },
    },
  },
  "/api/auth/verify-email/": {
    post: {
      operationId: "verifyEmail",
      summary: "Verify an email address",
      tags: auth,
      security: signedIn,
      requestBody: jsonBody(verifyEmailSchema, { code: { examples: ["123456"] } }),
      responses: { 200: data(user, "Verified user."), ...errors(400, 401, 403, 404, 500) },
    },
  },
  "/api/auth/verify-email/resend/": {
    post: {
      operationId: "resendVerificationEmail",
      summary: "Send a new verification code",
      tags: auth,
      security: signedIn,
      responses: {
        200: data(object({ email, resendAvailableAt: nullable(dateTime) }), "Verification email sent."),
        ...errors(400, 401, 403, 429, 500, 503),
      },
    },
  },
  "/api/auth/password-reset/request/": {
    post: {
      operationId: "requestPasswordReset",
      summary: "Request a password reset email",
      description: "The emailed link expires after 30 minutes. An unknown email address returns 400.",
      tags: auth,
      requestBody: jsonBody(forgotPasswordSchema),
      responses: { 200: data(sent, "Reset email sent."), ...errors(400, 403, 429, 500, 503) },
    },
  },
  "/api/auth/password-reset/confirm/": {
    post: {
      operationId: "confirmPasswordReset",
      summary: "Set a new password",
      description: "Uses the token from the emailed link and revokes the user's existing sessions.",
      tags: auth,
      requestBody: jsonBody(resetPasswordSchema, { password }),
      responses: { 200: data(object({ email }), "Password updated."), ...errors(400, 403, 500) },
    },
  },
  "/api/auth/google/": {
    get: {
      operationId: "startGoogleSignIn",
      summary: "Start Google sign-in in a browser",
      description: "Open this URL in a browser to follow the Google redirect. Linking requires a signed-in, verified customer.",
      tags: auth,
      security: optionalSession,
      parameters: [
        { name: "next", in: "query", schema: string, description: "Return path on the customer site." },
        { name: "signup", in: "query", schema: enabledFlag, description: "Use the sign-up page if the flow fails." },
        { name: "plan", in: "query", schema: string, description: "Plan slug to preserve if sign-up fails." },
        { name: "link", in: "query", schema: enabledFlag, description: "Link Google to the current customer." },
      ],
      responses: {
        307: redirect("Redirects to Google or account settings. Starting the Google flow sets an OAuth flow cookie."),
        503: googleUnavailable,
      },
    },
  },
  "/api/auth/google/callback/": {
    get: {
      operationId: "completeGoogleSignIn",
      summary: "Complete the Google browser flow",
      description: "Google calls this endpoint after authorization. The browser must send the flow cookie set by the start endpoint.",
      tags: auth,
      parameters: [
        { name: "state", in: "query", schema: string, description: "State returned by Google." },
        { name: "code", in: "query", schema: string, description: "Authorization code returned on success." },
        { name: "error", in: "query", schema: string, description: "Error returned by Google instead of a code." },
      ],
      responses: {
        307: redirect("Redirects to the return path or a page showing the result. Successful sign-in sets the session cookie."),
        503: googleUnavailable,
      },
    },
  },
  "/api/users/me/": {
    get: {
      operationId: "getProfile",
      summary: "Get my profile",
      tags: profile,
      security: signedIn,
      responses: { 200: data(user, "Current user."), ...errors(401, 500) },
    },
    patch: {
      operationId: "updateProfile",
      summary: "Update my profile",
      tags: profile,
      security: signedIn,
      requestBody: jsonBody(updateProfileSchema, { name: { description: "Send null to clear the display name." } }),
      responses: { 200: data(user, "Updated user."), ...errors(400, 401, 403, 404, 500) },
    },
  },
  "/api/users/me/photo/": {
    get: {
      operationId: "getProfilePhoto",
      summary: "Download my profile photo",
      tags: photos,
      security: signedIn,
      parameters: [{
        name: "v",
        in: "query",
        required: true,
        description: "Version from the current profile's image URL.",
        schema: { ...string, format: "uuid" },
      }],
      responses: { 200: content("image/webp", binary, "Profile photo."), ...errors(401, 404, 500, 503) },
    },
    post: {
      operationId: "uploadProfilePhoto",
      summary: "Upload my profile photo",
      description: "Requires a verified email. Send the image bytes directly in the request body.",
      tags: photos,
      security: signedIn,
      requestBody: {
        required: true,
        description: `Maximum ${PROFILE_PHOTO_MAX_BYTES / (1024 * 1024)} MiB and 25 megapixels.`,
        content: Object.fromEntries(PROFILE_PHOTO_TYPES.map((type) => [type, { schema: binary }])),
      },
      responses: {
        200: data(object({ image: { ...string, format: "uri-reference" } }), "New profile photo URL."),
        ...errors(400, 401, 403, 409, 413, 500, 503),
      },
    },
    delete: {
      operationId: "deleteProfilePhoto",
      summary: "Remove my profile photo",
      description: "Requires a verified email.",
      tags: photos,
      security: signedIn,
      responses: { 204: noContent, ...errors(401, 403, 409, 500, 503) },
    },
  },
  "/api/orders/{id}/invoice/": {
    get: {
      operationId: "downloadInvoice",
      summary: "Download an order invoice",
      description: "PDF invoice for one of the signed-in customer's paid orders. Unpaid, cancelled and other customers' orders return 404.",
      tags: orders,
      security: signedIn,
      parameters: idParameter(orderIdParams),
      responses: { 200: content("application/pdf", binary, "Invoice PDF, sent as an attachment."), ...errors(400, 401, 404, 500) },
    },
  },
  "/api/contact/": {
    post: {
      operationId: "sendContactMessage",
      summary: "Send a support message",
      tags: support,
      security: optionalSession,
      requestBody: jsonBody(contactSchema, {
        orderNumber: { description: "Order number such as AV-10482. An empty value is allowed." },
      }),
      responses: {
        201: data(object({ received: { const: true, type: "boolean" } }), "Message received."),
        ...errors(400, 403, 429, 500, 503),
      },
    },
  },
  "/api/users/": {
    get: {
      operationId: "listUsers",
      summary: "List users",
      description: "Requires a verified administrator session on the customer site.",
      tags: users,
      security: signedIn,
      parameters: queryParameters(listUsersQuery, {
        page: "Page number.",
        pageSize: "Number of users per page.",
        search: "Search by email or name.",
        role: "Filter by account role.",
      }),
      responses: {
        200: content("application/json", object({
          data: { type: "array", items: user },
          meta: object({ page: integer, pageSize: integer, total: integer }),
        }), "Paginated users."),
        ...errors(400, 401, 403, 500),
      },
    },
  },
  "/api/users/{id}/": {
    get: {
      operationId: "getUser",
      summary: "Get a user by ID",
      description: "Requires a verified administrator session on the customer site.",
      tags: users,
      security: signedIn,
      parameters: idParameter(userIdParams),
      responses: { 200: data(user, "Matching user."), ...errors(400, 401, 403, 404, 500) },
    },
    patch: {
      operationId: "updateUser",
      summary: "Change a user's role",
      description: "Requires a verified administrator session on the customer site. Role changes revoke the target user's sessions.",
      tags: users,
      security: signedIn,
      parameters: idParameter(userIdParams),
      requestBody: jsonBody(updateUserSchema),
      responses: { 200: data(user, "Updated user."), ...errors(400, 401, 403, 404, 500) },
    },
  },
};

export const customerTags = [...auth, ...profile, ...photos, ...orders, ...support, ...users];
