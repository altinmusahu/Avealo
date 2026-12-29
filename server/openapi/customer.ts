import { CURRENCIES } from "@/lib/currency";
import { PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_TYPES } from "@/lib/profile-photo";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signUpSchema,
  verifyEmailSchema,
} from "@/server/modules/auth/auth.schema";
import { googleAppExchangeSchema, googleAppStartSchema } from "@/server/modules/auth/google";
import { paginationQuery } from "@/server/core/pagination";
import { checkoutSchema, esimIdParams, orderIdParams, topUpSchema } from "@/server/modules/orders/orders.schema";
import { chatMessageSchema, chatPollQuery, startChatSchema } from "@/server/modules/support/chat.schema";
import { contactSchema } from "@/server/modules/support/support.schema";
import {
  changeEmailSchema,
  listUsersQuery,
  updateProfileSchema,
  updateUserSchema,
  userIdParams,
} from "@/server/modules/users/user.schema";
import {
  binary,
  boolean,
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

const chatMessage = object({
  id: string,
  sender: { type: "string", enum: ["CUSTOMER", "AGENT"] },
  body: string,
  createdAt: dateTime,
  author: { ...nullable(string), description: "Always null here. The team's replies are signed \"Avealo\"." },
});
const orders = ["Orders"];
const catalogue = ["Catalogue and checkout"];
const esims = ["My eSIMs"];
const user = schemaRef("User");
const orderStatus = {
  ...string,
  enum: ["PAID", "PARTIALLY_FULFILLED", "FULFILLED", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED"],
};
const orderSummary = object({
  id: string,
  orderNumber: { ...string, description: "e.g. AV-10013." },
  createdAt: dateTime,
  item: { ...string, description: "First eSIM's label, e.g. \"Japan · Nomad 10 GB\"." },
  status: orderStatus,
  totalMinor: { ...integer, description: "Total in minor units (cents)." },
  currency: { ...string, description: "ISO 4217, e.g. USD." },
  invoiceUrl: { ...nullable({ ...string, format: "uri-reference" }), description: "PDF invoice path (session required); null when there's none." },
});
const orderDetail = {
  allOf: [
    orderSummary,
    object({
      email: { ...email, description: "Where the eSIM and invoice were emailed." },
      items: {
        type: "array",
        items: object({
          id: string,
          label: string,
          countryName: string,
          flagCode: { ...nullable(string), description: "ISO 3166 alpha-2, lowercase; null for regional and global plans." },
          dataTotalMb: { ...nullable(integer), description: "null = unlimited." },
          validityDays: { ...nullable(integer), description: "null = never expires." },
          priceMinor: integer,
          status: { ...string, enum: ["PENDING", "PROCESSING", "FULFILLED", "FAILED"] },
          esim: nullable(object({
            id: string,
            iccid: string,
            lpaString: { ...string, description: "LPA activation code, e.g. LPA:1$smdp.example$CODE. Render it as a QR code." },
            status: { ...string, enum: ["PROVISIONING", "READY", "ACTIVE", "DEPLETED", "EXPIRED", "CANCELLED"] },
          })),
        }),
      },
    }),
  ],
};
const minorPrice = { ...integer, description: "US cents." };
const validity = { ...nullable(integer), description: "null = never expires." };
const dataAmount = { ...nullable(integer), description: "MB; null = unlimited." };
const destination = object({
  slug: string,
  name: string,
  countryCode: nullable(string),
  kind: { ...string, enum: ["country", "super", "global"] },
  region: string,
  countries: { ...integer, description: "How many countries it covers." },
  fromPriceMinor: nullable(minorPrice),
  currency: string,
});
const esimStatus = { ...string, enum: ["PROVISIONING", "READY", "ACTIVE", "DEPLETED", "EXPIRED", "CANCELLED"] };
const esimFields = {
  id: { ...string, description: "Starts with \"pending-\" while the eSIM is still being prepared." },
  countryName: string,
  code: string,
  flagCode: nullable(string),
  tone: string,
  planName: string,
  dataTotalMb: dataAmount,
  dataUsedMb: integer,
  validityDays: validity,
  status: esimStatus,
  expiresAt: nullable(dateTime),
};
const checkoutStart = {
  oneOf: [
    object({ url: { ...string, format: "uri", description: "Paysera's payment page: open it in a browser." }, orderNumber: string }),
    object({ window: object({ data: string, sign: string }), successUrl: { ...string, format: "uri" }, orderNumber: string }),
  ],
};
const payment = {
  method: { description: "\"card\" goes straight to the card form where possible; \"other\" shows every way to pay." },
  priceMinor: { description: "The price shown to the customer, in US cents. If it has changed since, the answer is 409." },
};
const sent = object({ sent: { const: true, type: "boolean" } });
const password = { format: "password" };
const enabledFlag = { ...string, enum: ["1"] };
const appReturnUrl = {
  ...string,
  description: "avealo://auth/google, or exp://<host>/--/auth/google (exps:// over HTTPS) in Expo Go.",
  examples: ["avealo://auth/google"],
};
const codeChallenge = { ...string, pattern: "^[A-Za-z0-9_-]{43}$", description: "base64url(SHA-256(codeVerifier))." };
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
        { name: "client", in: "query", schema: { ...string, enum: ["app"] }, description: "Mobile app flow; use the URL from POST /api/auth/google/app/." },
        { name: "returnUrl", in: "query", schema: appReturnUrl, description: "Mobile app flow: where the result is sent. Required with client=app." },
        { name: "codeChallenge", in: "query", schema: codeChallenge, description: "Mobile app flow: PKCE S256 challenge. Required with client=app." },
      ],
      responses: {
        307: redirect("Redirects to Google or account settings. Starting the Google flow sets an OAuth flow cookie."),
        400: content("text/plain", string, "Invalid mobile app parameters."),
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
        307: redirect(
          "Redirects to the return path or a page showing the result. Successful sign-in sets the session cookie. " +
            "Mobile app flows instead redirect to the app's returnUrl with ?code=<one-time code> on success, or " +
            "?error=cancelled|failed|existing, and set no session cookie.",
        ),
        503: googleUnavailable,
      },
    },
  },
  "/api/auth/google/app/": {
    post: {
      operationId: "startGoogleAppSignIn",
      summary: "Start Google sign-in from the mobile app",
      description:
        "Returns the URL for the app to open in an auth browser session. When the flow ends, the browser is sent to " +
        "returnUrl with ?code=<one-time code> or ?error=cancelled|failed|existing. Trade the code at " +
        "/api/auth/google/app/exchange/ within 2 minutes.",
      tags: auth,
      requestBody: jsonBody(googleAppStartSchema, { returnUrl: appReturnUrl, codeChallenge }),
      responses: {
        200: data(object({ url: { ...string, format: "uri" } }), "URL that starts the Google browser flow."),
        ...errors(400, 403, 500, 503),
      },
    },
  },
  "/api/auth/google/app/exchange/": {
    post: {
      operationId: "exchangeGoogleAppCode",
      summary: "Trade a mobile app Google code for a session",
      description:
        "Redeems the one-time code from the app's returnUrl with the PKCE verifier whose S256 hash was sent as " +
        "codeChallenge. Codes expire after 2 minutes and work once. Issues a 30-day session.",
      tags: auth,
      requestBody: jsonBody(googleAppExchangeSchema),
      responses: { 200: sessionResponse("Signed in."), ...errors(400, 401, 403, 429, 500) },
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
  "/api/users/me/email/": {
    get: {
      operationId: "getPendingEmailChange",
      summary: "Get my pending email change",
      tags: profile,
      security: signedIn,
      responses: {
        200: data(nullable(object({ email, resendAvailableAt: nullable(dateTime) })), "The new address waiting for its code, or null."),
        ...errors(401, 500),
      },
    },
    post: {
      operationId: "requestEmailChange",
      summary: "Change my email address",
      description:
        "Emails a 6-digit code to the new address. The current address stays in use until the code is confirmed at " +
        "/api/users/me/email/verify/. Codes expire after 10 minutes; a new one can be requested after 1 minute.",
      tags: profile,
      security: signedIn,
      requestBody: jsonBody(changeEmailSchema),
      responses: {
        200: data(object({ email, resendAvailableAt: nullable(dateTime) }), "Code sent to the new address."),
        ...errors(400, 401, 403, 409, 429, 500, 503),
      },
    },
    delete: {
      operationId: "cancelEmailChange",
      summary: "Cancel my pending email change",
      tags: profile,
      security: signedIn,
      responses: { 204: noContent, ...errors(401, 500) },
    },
  },
  "/api/users/me/email/verify/": {
    post: {
      operationId: "confirmEmailChange",
      summary: "Confirm my new email address",
      description: "Moves the account to the new address and tells the old address about the change.",
      tags: profile,
      security: signedIn,
      requestBody: jsonBody(verifyEmailSchema, { code: { examples: ["123456"] } }),
      responses: { 200: data(user, "User with the new email."), ...errors(400, 401, 403, 409, 500) },
    },
  },
  "/api/users/me/password/": {
    post: {
      operationId: "changePassword",
      summary: "Change my password",
      description:
        "Requires the current password; 5 attempts per account per 15 minutes. Signs out every other session " +
        "of the account; the one making the change stays signed in. Accounts without a password, or users " +
        "who forgot theirs, use /api/users/me/password/set-link/.",
      tags: profile,
      security: signedIn,
      requestBody: jsonBody(changePasswordSchema),
      responses: {
        200: data(object({ signedOutSessions: integer }), "Password changed."),
        ...errors(400, 401, 403, 429, 500),
      },
    },
  },
  "/api/users/me/password/set-link/": {
    post: {
      operationId: "sendSetPasswordLink",
      summary: "Email me a link to set or reset my password",
      description:
        "Emails a 30-minute link to choose a password: for accounts that only sign in with Google, or when the " +
        "current password is forgotten. Setting it through the link signs out every session.",
      tags: profile,
      security: signedIn,
      responses: {
        200: data(object({ sent: { type: "boolean" }, email }), "Link sent."),
        ...errors(401, 403, 429, 500, 503),
      },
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
  "/api/users/me/orders/": {
    get: {
      operationId: "listMyOrders",
      summary: "List my orders",
      description:
        "The signed-in customer's orders, newest first. Unpaid and abandoned checkouts are not listed. Orders bought signed out with the account's verified email are linked to the account first. Requires a verified email.",
      tags: orders,
      security: signedIn,
      parameters: queryParameters(paginationQuery, { page: "Page number.", pageSize: "Number of orders per page (max 100)." }),
      responses: {
        200: content("application/json", object({
          data: { type: "array", items: orderSummary },
          meta: object({ page: integer, pageSize: integer, total: integer }),
        }), "Paginated orders."),
        ...errors(400, 401, 403, 500),
      },
    },
  },
  "/api/users/me/orders/{id}/": {
    get: {
      operationId: "getMyOrder",
      summary: "Get one of my orders",
      description:
        "An order with its eSIMs. `esim` is null until the eSIM is delivered; then `lpaString` is the activation code its QR code encodes. Other customers' orders return 404. Requires a verified email.",
      tags: orders,
      security: signedIn,
      parameters: idParameter(orderIdParams),
      responses: { 200: data(orderDetail, "The order."), ...errors(400, 401, 403, 404, 500) },
    },
  },
  "/api/catalogue/": {
    get: {
      operationId: "listDestinations",
      summary: "List the destinations on sale",
      tags: catalogue,
      responses: { 200: data({ type: "array", items: destination }, "Countries, regions and global plans."), ...errors(429, 500, 503) },
    },
  },
  "/api/catalogue/{slug}/": {
    get: {
      operationId: "getDestination",
      summary: "Get a destination and its plans",
      tags: catalogue,
      parameters: [{ name: "slug", in: "path", required: true, schema: string }],
      responses: {
        200: data(
          {
            allOf: [
              destination,
              object({
                coverage: { type: "array", items: object({ code: string, name: string, networks: { type: "array", items: string } }) },
                plans: {
                  type: "array",
                  items: object({
                    id: { ...string, description: "Send it as planId to /api/checkout/." },
                    name: nullable(string),
                    dataMb: dataAmount,
                    validityDays: validity,
                    includesCalls: boolean,
                    networks: { type: "array", items: string, description: "The networks this plan connects to, in all its countries." },
                    priceMinor: minorPrice,
                    currency: string,
                  }),
                },
              }),
            ],
          },
          "The destination.",
        ),
        ...errors(400, 404, 429, 500, 503),
      },
    },
  },
  "/api/currency/rates/": {
    get: {
      operationId: "getExchangeRates",
      summary: "Get the exchange rates for showing prices",
      description:
        "What one US dollar is worth, refreshed about every 10 minutes. For display only: customers are always charged in US dollars. " +
        "A currency without a usable rate is left out; show its prices in US dollars then.",
      tags: catalogue,
      responses: {
        200: data(
          object({
            base: { ...string, const: "USD" },
            rates: {
              type: "object",
              properties: Object.fromEntries(CURRENCIES.map((code) => [code, { type: "number", exclusiveMinimum: 0 }])),
              required: ["USD"],
              examples: [{ USD: 1, EUR: 0.93, CHF: 0.86 }],
            },
          }),
          "The rates.",
        ),
        ...errors(429, 500),
      },
    },
  },
  "/api/checkout/": {
    post: {
      operationId: "startCheckout",
      summary: "Buy an eSIM",
      description:
        "Creates the order and returns where to pay. The eSIM is delivered by email, and in My eSIMs for account holders, once Paysera confirms the payment. " +
        "Signed-out buyers must send an email.",
      tags: catalogue,
      security: optionalSession,
      requestBody: jsonBody(checkoutSchema, { ...payment, destination: { description: "The destination's slug." } }),
      responses: { 201: data(checkoutStart, "Where to pay."), ...errors(400, 401, 403, 404, 409, 429, 500, 502, 503) },
    },
  },
  "/api/users/me/esims/": {
    get: {
      operationId: "listMyEsims",
      summary: "List my eSIMs",
      description: "Newest first, with paid ones still being prepared at the top. Requires a verified email.",
      tags: esims,
      security: signedIn,
      responses: { 200: data({ type: "array", items: object(esimFields) }, "The eSIMs."), ...errors(401, 403, 500) },
    },
  },
  "/api/users/me/esims/{id}/": {
    get: {
      operationId: "getMyEsim",
      summary: "Get one of my eSIMs",
      description: "With its activation code, history and the top-ups it accepts. Other customers' eSIMs return 404.",
      tags: esims,
      security: signedIn,
      parameters: idParameter(esimIdParams),
      responses: {
        200: data(
          object({
            ...esimFields,
            iccid: nullable(string),
            lpaString: { ...nullable(string), description: "LPA activation code; render it as a QR code. Treat it like a password." },
            phoneNumber: nullable(string),
            orderNumber: string,
            purchasedAt: dateTime,
            usageUpdatedAt: nullable(dateTime),
            history: {
              type: "array",
              items: object({
                id: string,
                kind: { ...string, enum: ["PURCHASE", "TOP_UP"] },
                dataMb: dataAmount,
                pending: { ...boolean, description: "Paid, but the data isn't on the eSIM yet." },
                createdAt: dateTime,
                orderNumber: string,
                amountMinor: integer,
                currency: string,
                invoiceUrl: nullable({ ...string, format: "uri-reference" }),
              }),
            },
            topUpOptions: {
              type: "array",
              items: object({ id: string, dataMb: dataAmount, extraDays: validity, priceMinor: minorPrice, currency: string }),
            },
          }),
          "The eSIM.",
        ),
        ...errors(400, 401, 403, 404, 500),
      },
    },
  },
  "/api/users/me/esims/{id}/top-ups/": {
    post: {
      operationId: "topUpEsim",
      summary: "Add data to one of my eSIMs",
      description: "optionId is one of the eSIM's topUpOptions. The data is added once Paysera confirms the payment.",
      tags: esims,
      security: signedIn,
      parameters: idParameter(esimIdParams),
      requestBody: jsonBody(topUpSchema, payment),
      responses: { 201: data(checkoutStart, "Where to pay."), ...errors(400, 401, 403, 404, 409, 429, 500, 502, 503) },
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
  "/api/support/chat/": {
    get: {
      operationId: "getSupportChat",
      summary: "Get the support chat",
      description:
        "The visitor's current chat, found by the `avealo_support` cookie set when the chat started or, when signed in, by account. Poll it every few seconds while the chat is open.",
      tags: support,
      security: optionalSession,
      parameters: queryParameters(chatPollQuery, {
        after: "Only messages created at or after this time (ISO 8601). Merge the results by id.",
        seen: "Send 1 while the chat is on screen. This marks the team's replies as read.",
      }),
      responses: {
        200: data(
          object({
            conversation: nullable(object({ id: string, status: { type: "string", enum: ["OPEN", "CLOSED"] }, name: string })),
            messages: { type: "array", items: chatMessage },
            unread: integer,
          }),
          "The chat, or a null conversation when the visitor has none.",
        ),
        ...errors(400, 500),
      },
    },
    post: {
      operationId: "startSupportChat",
      summary: "Start a support chat",
      description:
        "Starts a chat and sets the `avealo_support` cookie. If the visitor already has an open chat, the message is added to that chat instead. Guests must send `name` and `email`. Signed-in customers can leave them out.",
      tags: support,
      security: optionalSession,
      requestBody: jsonBody(startChatSchema),
      responses: {
        201: data(object({ started: { const: true, type: "boolean" } }), "Chat started."),
        ...errors(400, 403, 429, 500),
      },
    },
  },
  "/api/support/chat/messages/": {
    post: {
      operationId: "sendSupportChatMessage",
      summary: "Send a message in the support chat",
      tags: support,
      security: optionalSession,
      requestBody: jsonBody(chatMessageSchema),
      responses: {
        201: data(chatMessage, "The stored message."),
        ...errors(400, 403, 404, 409, 429, 500),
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

export const customerTags = [...auth, ...profile, ...photos, ...catalogue, ...esims, ...orders, ...support, ...users];
