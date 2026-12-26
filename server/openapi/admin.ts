import { Currency, PlanCoverage, PlanTier, RefundStatus, UserRole } from "@/lib/generated/prisma/enums";
import {
  adminIdParams,
  createCouponSchema,
  createOrderSchema,
  customersQuery,
  esimActionSchema,
  fulfilmentActionSchema,
  ordersQuery,
  refundSchema,
  settingsSchema,
  supplierRefundSchema,
  updateCustomerSchema,
  updatePlanSchema,
} from "@/server/modules/admin/admin.schema";
import { adminLoginSchema, forgotPasswordSchema, resetPasswordSchema } from "@/server/modules/auth/auth.schema";
import {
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
  unionBody,
  type Paths,
} from "./shared";

const auth = ["Staff authentication"];
const customers = ["Customers"];
const orders = ["Orders"];
const plans = ["Plans"];
const coupons = ["Coupons"];
const webhooks = ["Webhooks"];
const fulfilment = ["Fulfilment"];
const id = idParameter(adminIdParams);
const yes = { const: true, ...boolean };
const password = { format: "password" };
const csvExport = {
  ...content("text/csv", string, "CSV attachment with up to 10,000 matching records."),
  headers: { "Content-Disposition": { description: "CSV attachment filename.", schema: string } },
};

export const adminPaths: Paths = {
  "/api/admin/auth/login/": {
    post: {
      operationId: "adminLogin",
      summary: "Sign in as staff",
      description: "Only verified administrators can sign in. The browser session expires on the server after 12 hours.",
      tags: auth,
      requestBody: jsonBody(adminLoginSchema, { password }),
      responses: { 200: sessionResponse("Staff session created."), ...errors(400, 401, 403, 429, 500) },
    },
  },
  "/api/admin/auth/logout/": {
    post: {
      operationId: "adminLogout",
      summary: "Sign out of the admin panel",
      tags: auth,
      security: optionalSession,
      responses: { 204: noContent, ...errors(403, 500) },
    },
  },
  "/api/admin/auth/password-reset/request/": {
    post: {
      operationId: "requestAdminPasswordReset",
      summary: "Request a staff password reset",
      description: "Eligible administrators receive a reset link. The same response is returned for every valid email address.",
      tags: auth,
      requestBody: jsonBody(forgotPasswordSchema),
      responses: { 200: data(object({ sent: yes }), "Request accepted."), ...errors(400, 403, 429, 500) },
    },
  },
  "/api/admin/auth/password-reset/confirm/": {
    post: {
      operationId: "confirmAdminPasswordReset",
      summary: "Set a new password from a staff reset link",
      description: "Uses the token from the emailed link and revokes the user's existing sessions.",
      tags: auth,
      requestBody: jsonBody(resetPasswordSchema, { password }),
      responses: { 200: data(object({ email }), "Password updated."), ...errors(400, 403, 500) },
    },
  },
  "/api/admin/customers/export/": {
    get: {
      operationId: "exportCustomers",
      summary: "Export customers as CSV",
      tags: customers,
      security: signedIn,
      parameters: queryParameters(customersQuery, {
        q: "Search by email or name.",
        role: "Filter by account role.",
        email: "Filter by email verification status.",
      }),
      responses: { 200: csvExport, ...errors(401, 403, 500) },
    },
  },
  "/api/admin/customers/{id}/": {
    patch: {
      operationId: "updateCustomerRole",
      summary: "Change a customer's role",
      description: "Changing the role signs the user out on all devices.",
      tags: customers,
      security: signedIn,
      parameters: id,
      requestBody: jsonBody(updateCustomerSchema),
      responses: {
        200: data(object({ role: { ...string, enum: Object.values(UserRole) } }), "Current role."),
        ...errors(400, 401, 403, 404, 409, 500),
      },
    },
    delete: {
      operationId: "deleteCustomer",
      summary: "Delete a customer account",
      tags: customers,
      security: signedIn,
      parameters: id,
      responses: { 200: data(object({ deleted: yes }), "Account deleted."), ...errors(400, 401, 403, 404, 409, 500) },
    },
  },
  "/api/admin/customers/{id}/sessions/": {
    delete: {
      operationId: "revokeCustomerSessions",
      summary: "Revoke a customer's sessions on all devices",
      tags: customers,
      security: signedIn,
      parameters: id,
      responses: {
        200: data(object({ revoked: integer }), "Number of revoked sessions."),
        ...errors(400, 401, 403, 404, 500),
      },
    },
  },
  "/api/admin/customers/{id}/password-reset/": {
    post: {
      operationId: "sendCustomerPasswordReset",
      summary: "Email a customer a password reset link",
      tags: customers,
      security: signedIn,
      parameters: id,
      responses: {
        200: data(object({ sentTo: email }), "Reset email sent."),
        ...errors(400, 401, 403, 404, 429, 500, 503),
      },
    },
  },
  "/api/admin/orders/": {
    post: {
      operationId: "createComplimentaryOrder",
      summary: "Create a complimentary order",
      description: "Creates a zero-charge order and queues it for fulfilment.",
      tags: orders,
      security: signedIn,
      requestBody: jsonBody(createOrderSchema),
      responses: {
        201: data(object({ id: string, orderNumber: string }), "Order created."),
        ...errors(400, 401, 403, 409, 500),
      },
    },
  },
  "/api/admin/orders/export/": {
    get: {
      operationId: "exportOrders",
      summary: "Export orders as CSV",
      tags: orders,
      security: signedIn,
      parameters: queryParameters(ordersQuery, {
        q: "Search by order number, email, Paysera order ID or Paysera payment ID.",
        status: "Order status. ATTENTION includes failed, partially fulfilled, and 3-D Secure orders.",
        source: "Filter by order source.",
        currency: "Filter by order currency.",
      }),
      responses: { 200: csvExport, ...errors(401, 403, 500) },
    },
  },
  "/api/admin/orders/{id}/retry/": {
    post: {
      operationId: "retryOrderFulfilment",
      summary: "Requeue failed order items",
      description: "Only items Keepgo certainly didn't issue, with their original idempotency key. Anything else is decided under Fulfilment.",
      tags: orders,
      security: signedIn,
      parameters: id,
      responses: {
        200: data(object({ queued: integer }), "Number of items queued."),
        ...errors(400, 401, 403, 404, 409, 500),
      },
    },
  },
  "/api/admin/orders/{id}/resend-email/": {
    post: {
      operationId: "resendEsimEmail",
      summary: "Resend delivered eSIM details by email",
      tags: orders,
      security: signedIn,
      parameters: id,
      responses: {
        200: data(object({ sentTo: email, esims: integer }), "Recipient and number of eSIMs sent."),
        ...errors(400, 401, 403, 404, 409, 500, 503),
      },
    },
  },
  "/api/admin/orders/{id}/refund/": {
    post: {
      operationId: "refundOrder",
      summary: "Refund an order payment through Paysera",
      tags: orders,
      security: signedIn,
      parameters: id,
      requestBody: jsonBody(refundSchema, { amountMinor: { description: "Amount in the order currency's minor units." } }),
      responses: {
        200: data(object({
          refundId: string,
          status: { ...string, enum: Object.values(RefundStatus) },
        }), "Paysera refund ID and recorded status."),
        ...errors(400, 401, 403, 404, 409, 500, 502, 503),
      },
    },
  },
  "/api/admin/orders/{id}/cancel/": {
    post: {
      operationId: "cancelOrder",
      summary: "Cancel an eligible order and its open payment intents",
      tags: orders,
      security: signedIn,
      parameters: id,
      responses: {
        200: data(object({ cancelled: yes }), "Order cancelled."),
        ...errors(400, 401, 403, 404, 409, 500, 502, 503),
      },
    },
  },
  "/api/admin/fulfilments/{id}/": {
    post: {
      operationId: "decideFulfilment",
      summary: "Decide about one Keepgo purchase",
      description:
        "recheck looks at Keepgo again; retry repeats the same request with the same key; attach adopts an eSIM Keepgo already issued; " +
        "fail gives up so the customer can be refunded; order-again is a new purchase that spends the balance again. Written to the audit log.",
      tags: fulfilment,
      security: signedIn,
      parameters: id,
      requestBody: unionBody(fulfilmentActionSchema),
      responses: { 200: data(object({}), "Done, or queued for the worker."), ...errors(400, 401, 403, 404, 409, 500, 502) },
    },
  },
  "/api/admin/esims/{id}/": {
    post: {
      operationId: "manageEsim",
      summary: "Refresh, block, restore or claim an eSIM at Keepgo",
      description: "supplier-refund asks Keepgo for our money back; refunding the customer is a separate step on the order.",
      tags: fulfilment,
      security: signedIn,
      parameters: id,
      requestBody: unionBody(esimActionSchema),
      responses: { 200: data(object({}), "Done."), ...errors(400, 401, 403, 404, 409, 500, 502) },
    },
  },
  "/api/admin/supplier-refunds/{id}/": {
    patch: {
      operationId: "updateSupplierRefund",
      summary: "Record how Keepgo decided about a refund",
      tags: fulfilment,
      security: signedIn,
      parameters: id,
      requestBody: jsonBody(supplierRefundSchema),
      responses: { 200: data(object({ updated: yes }), "Saved."), ...errors(400, 401, 403, 404, 500) },
    },
  },
  "/api/admin/settings/": {
    patch: {
      operationId: "updateSettings",
      summary: "Change markup, payment fees and alerts",
      description: "Recalculates every price without a rule of its own. Rates are in basis points (2000 = 20%), amounts in US cents.",
      tags: plans,
      security: signedIn,
      requestBody: jsonBody(settingsSchema),
      responses: { 200: data(object({ repriced: integer }), "Saved settings and the number of changed prices."), ...errors(400, 401, 403, 500) },
    },
  },
  "/api/admin/catalogue/sync/": {
    post: {
      operationId: "syncCatalogue",
      summary: "Read Keepgo's bundles and costs now",
      tags: plans,
      security: signedIn,
      responses: { 200: data(object({ requested: yes }), "The worker starts within seconds."), ...errors(401, 403, 500) },
    },
  },
  "/api/admin/plans/{id}/": {
    patch: {
      operationId: "updatePlan",
      summary: "Update a plan's price, markup, featuring, or archiving",
      description: "Plans themselves come from Keepgo. A price override is in US cents; null goes back to cost plus markup.",
      tags: plans,
      security: signedIn,
      parameters: id,
      requestBody: jsonBody(updatePlanSchema),
      responses: {
        200: data(nullable(schemaRef("PlanDetails")), "Updated plan."),
        ...errors(400, 401, 403, 404, 409, 500),
      },
    },
  },
  "/api/admin/coupons/": {
    post: {
      operationId: "createCoupon",
      summary: "Create a discount coupon",
      tags: coupons,
      security: signedIn,
      requestBody: jsonBody(createCouponSchema, {
        value: { description: "A percentage from 1 to 100, or an amount in EUR cents." },
        expiresOn: { description: "Valid through the end of this date in UTC. Send null for no expiry." },
      }),
      responses: {
        201: data(object({ id: string, code: string }), "Coupon created."),
        ...errors(400, 401, 403, 500),
      },
    },
  },
  "/api/admin/coupons/{id}/expire/": {
    post: {
      operationId: "expireCoupon",
      summary: "End a coupon immediately",
      tags: coupons,
      security: signedIn,
      parameters: id,
      responses: { 200: data(object({ expired: yes }), "Coupon ended."), ...errors(400, 401, 403, 404, 409, 500) },
    },
  },
  "/api/admin/webhooks/{id}/replay/": {
    post: {
      operationId: "replayWebhook",
      summary: "Requeue a webhook event",
      tags: webhooks,
      security: signedIn,
      parameters: id,
      responses: { 200: data(object({ queued: yes }), "Event queued."), ...errors(400, 401, 403, 404, 409, 500) },
    },
  },
  "/api/admin/webhooks/{id}/ignore/": {
    post: {
      operationId: "ignoreWebhook",
      summary: "Mark a webhook event as ignored",
      tags: webhooks,
      security: signedIn,
      parameters: id,
      responses: { 200: data(object({ ignored: yes }), "Event ignored."), ...errors(400, 401, 403, 404, 409, 500) },
    },
  },
};

export const adminTags = [...auth, ...customers, ...orders, ...fulfilment, ...plans, ...coupons, ...webhooks];

export const adminSchemas = {
  PlanDetails: object({
    id: string,
    slug: string,
    tier: { ...string, enum: Object.values(PlanTier) },
    coverage: { ...string, enum: Object.values(PlanCoverage) },
    dataMb: nullable(integer),
    validityDays: { ...nullable(integer), description: "null = never expires." },
    providerPackageCode: string,
    costMinor: integer,
    isFeatured: boolean,
    archivedAt: nullable(dateTime),
    withdrawnAt: { ...nullable(dateTime), description: "Set while Keepgo doesn't offer the plan." },
    destinationName: nullable(string),
    priceOverrideMinor: nullable(integer),
    allowBelowCost: boolean,
    saleBlocked: { ...boolean, description: "Off sale because it would sell at a loss after payment fees." },
    bundle: nullable(object({
      id: integer,
      name: string,
      markupBps: nullable(integer),
      isActive: boolean,
      isEsim: boolean,
      kycRequired: boolean,
      syncedAt: nullable(dateTime),
    })),
    provider: object({ name: string }),
    prices: {
      type: "array",
      items: object({ currency: { ...string, enum: Object.values(Currency) }, amountMinor: integer }),
    },
    _count: object({ countries: integer }),
    countries: {
      type: "array",
      items: object({
        country: object({ name: string, isoCode: string, region: nullable(object({ name: string })) }),
      }),
    },
    soldLast30Days: integer,
  }),
};
