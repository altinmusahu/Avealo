import "server-only";
import { createHash, createHmac, createPublicKey, timingSafeEqual, verify, X509Certificate, type KeyObject } from "node:crypto";
import { PaymentGatewayError } from "./paysera";

/*
 * Paysera Checkout Classic, used only for its Payment Window: Paysera's own
 * card form (cardholder name, number, expiry, CVC, 3-D Secure) opens in a
 * window over our checkout page, so the customer never leaves avealo.com and
 * card details go straight to Paysera, never to us.
 * https://developers.paysera.com/guides/checkout-classic/additional-features/payment-window
 *
 *   server   data = base64url(query string), sign = md5(data + project password)
 *   browser  new PayseraCheckout.App().pay({ data, sign })  (see CardWindow.tsx)
 *   Paysera  calls callbackurl with data + ss1/ss2; we answer "OK"
 *
 * Credentials: a Checkout Classic project's id and password (not the Checkout
 * Modern API client). The window takes real cards only: no test payments.
 */

/** Paysera's script for the Payment Window, loaded only on the checkout page. */
export const PAYMENT_WINDOW_SCRIPT = "https://bank.paysera.com/assets/js/paysera-checkout/app.min.js";
const PUBLIC_KEY_URL = "https://www.paysera.com/download/public.key";
const API_VERSION = "1.8";
/** Status 1 is the only "paid" result. */
export const CLASSIC_PAID = "1";

/** The callback's fields we use (version 1.8: amounts in cents). */
export type ClassicCallback = {
  projectid: string;
  orderid: string;
  status: string;
  test: string;
  amount: string;
  currency: string;
  payamount?: string;
  paycurrency?: string;
  requestid?: string;
  payment?: string;
  [field: string]: string | undefined;
};

/** Base64 with Paysera's URL-safe characters ("+" → "-", "/" → "_"), padding kept. */
const encode = (text: string) => Buffer.from(text, "utf8").toString("base64").replaceAll("+", "-").replaceAll("/", "_");
const decode = (data: string) => Buffer.from(data.replaceAll("-", "+").replaceAll("_", "/"), "base64").toString("utf8");
const md5 = (text: string) => createHash("md5").update(text, "utf8").digest("hex");

export class PayseraClassicGateway {
  private publicKey: Promise<KeyObject> | null = null;

  constructor(
    private readonly projectId: string | undefined,
    private readonly password: string | undefined,
  ) {}

  get configured() {
    return Boolean(this.projectId && /^\d+$/.test(this.projectId) && this.password);
  }

  /** The signed `{ data, sign }` the browser hands to the Payment Window. */
  windowRequest(input: {
    orderId: string;
    amountMinor: number;
    currency: string;
    email: string;
    acceptUrl: string;
    cancelUrl: string;
    callbackUrl: string;
    /** ISO 639-2/B, e.g. "ENG". */
    lang: string;
    paytext: string;
  }) {
    if (!this.configured) {
      throw new PaymentGatewayError("Card window isn’t configured (set PAYSERA_CLASSIC_PROJECT_ID and PAYSERA_CLASSIC_PASSWORD)", 503);
    }
    const query = new URLSearchParams({
      projectid: this.projectId!,
      orderid: input.orderId,
      amount: String(input.amountMinor),
      currency: input.currency,
      accepturl: input.acceptUrl,
      cancelurl: input.cancelUrl,
      callbackurl: input.callbackUrl,
      version: API_VERSION,
      lang: input.lang,
      paytext: input.paytext.slice(0, 255),
      p_email: input.email,
      // The window: card only, and never a test payment (Paysera doesn't allow test payments in it).
      frame: "1",
      payment: "card",
      test: "0",
    });
    const data = encode(query.toString());
    return { data, sign: md5(data + this.password) };
  }

  /** The key in an order's return link (see PayseraGateway.returnKey), signed with the project password. */
  returnKey(orderId: string) {
    return createHmac("sha256", this.password ?? "").update(`avealo-checkout-return:${orderId}`).digest("base64url");
  }

  checkReturnKey(orderId: string, key: string) {
    const expected = Buffer.from(this.returnKey(orderId));
    const given = Buffer.from(key);
    return this.configured && given.length === expected.length && timingSafeEqual(given, expected);
  }

  /**
   * Checks and reads a callback. ss2 (RSA-SHA1 with Paysera's public key) is
   * checked when sent, else ss1 (md5 with our project password). Encrypted
   * callbacks aren't supported: leave "encryption" off in the project settings.
   */
  async parseCallback(params: URLSearchParams): Promise<ClassicCallback> {
    if (!this.configured) throw new PaymentGatewayError("Card window isn’t configured", 503);
    const data = params.get("data");
    const ss1 = params.get("ss1");
    const ss2 = params.get("ss2");
    if (!data) throw new PaymentGatewayError("Paysera callback without data", 400);
    if (!ss1 && !ss2) {
      throw new PaymentGatewayError("Encrypted Paysera callbacks aren’t supported: turn encryption off in the project settings", 400);
    }

    const valid = ss2 ? await this.checkSs2(data, ss2) : this.checkSs1(data, ss1!);
    if (!valid) throw new PaymentGatewayError("Invalid Paysera signature", 400);

    const fields = Object.fromEntries(new URLSearchParams(decode(data))) as ClassicCallback;
    if (fields.projectid !== this.projectId) throw new PaymentGatewayError("Callback for another Paysera project", 400);
    return fields;
  }

  private checkSs1(data: string, ss1: string) {
    const expected = Buffer.from(md5(data + this.password));
    const given = Buffer.from(ss1.toLowerCase());
    return given.length === expected.length && timingSafeEqual(given, expected);
  }

  private async checkSs2(data: string, ss2: string) {
    const signature = Buffer.from(ss2.replaceAll("-", "+").replaceAll("_", "/"), "base64");
    return verify("RSA-SHA1", Buffer.from(data, "utf8"), await this.loadPublicKey(), signature);
  }

  /** Paysera's public key, fetched once per server process. */
  private loadPublicKey() {
    this.publicKey ??= (async () => {
      const res = await fetch(PUBLIC_KEY_URL, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new PaymentGatewayError(`Couldn’t load Paysera’s public key (${res.status})`);
      const pem = await res.text();
      return pem.includes("BEGIN CERTIFICATE") ? new X509Certificate(pem).publicKey : createPublicKey(pem);
    })().catch((error) => {
      this.publicKey = null; // Try again on the next callback.
      throw error;
    });
    return this.publicKey;
  }
}

/** Our language codes → Paysera Classic's ISO 639-2/B codes. */
export const CLASSIC_LANG: Record<string, string> = { en: "ENG", de: "GER", fr: "FRE", it: "ITA", es: "SPA", ru: "RUS" };
