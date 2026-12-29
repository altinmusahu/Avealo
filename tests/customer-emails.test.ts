import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { planLabel } from "@/lib/admin/labels";
import { LOCALE_META, LOCALES, type Locale } from "@/lib/i18n/config";
import type { MailMessage } from "@/server/core/mailer";
import { delayEmail, esimDetailsEmail, lowDataEmail, topUpEmail } from "@/server/modules/admin/orders.emails";
import { emailChangeCodeEmail, emailChangedNoticeEmail, verificationCodeEmail } from "@/server/modules/auth/auth.emails";
import { passwordResetEmail } from "@/server/modules/auth/password-reset.emails";
import { planNames } from "@/server/modules/catalogue/plan-names";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { chatReplyEmail } from "@/server/modules/support/chat.emails";
import { customerConfirmationEmail } from "@/server/modules/support/support.emails";
import { rememberLanguage } from "@/server/modules/users/language";
import { db, openShop, type Shop } from "./shop";

const invoice = { filename: "invoice.pdf", content: new Uint8Array() };
const contact = { topic: "billing", name: "Ana <b>", email: "ana@avealo.test", message: "Hello & hi", orderNumber: "AV-10482" } as const;

const everyEmail = (locale: Locale): Promise<Record<string, MailMessage>> =>
  Promise.all(
    Object.entries({
      verify: verificationCodeEmail("a@avealo.test", "123456", locale),
      change: emailChangeCodeEmail("a@avealo.test", "123456", locale),
      changed: emailChangedNoticeEmail("a@avealo.test", "new@avealo.test", locale),
      reset: passwordResetEmail("a@avealo.test", "https://avealo.com/reset-password/?token=x", { minutes: 30, requestedByAdmin: false }, locale),
      resetByStaff: passwordResetEmail("a@avealo.test", "https://avealo.com/x", { minutes: 30, requestedByAdmin: true }, locale),
      esim: esimDetailsEmail("a@avealo.test", "AV-10482", [{ label: "Test · 1 GB", iccid: "8900", lpaString: "LPA:1$smdp.test$CODE", phoneNumber: "+15550100" }], locale, invoice),
      topUp: topUpEmail("a@avealo.test", "AV-10482", "1 GB", locale, invoice),
      delay: delayEmail("a@avealo.test", "AV-10482", locale),
      lowData: lowDataEmail("a@avealo.test", "Test · 1 GB", "120 MB", locale, "esim-1"),
      lowDataGuest: lowDataEmail("a@avealo.test", "Test · 1 GB", "120 MB", locale, null),
      contact: customerConfirmationEmail(contact, "info@avealo.test", true, locale),
      contactGuest: customerConfirmationEmail({ ...contact, orderNumber: undefined }, "info@avealo.test", false, locale),
      chat: chatReplyEmail({ id: "1", name: "Ana B", email: "a@avealo.test", userId: null }, "Sure!", "info@avealo.test", locale),
    }).map(async ([name, mail]) => [name, await mail] as const),
  ).then(Object.fromEntries);

describe("customer emails", () => {
  it("are written in every language, with nothing left unfilled", async () => {
    const english = await everyEmail("en");
    for (const locale of LOCALES) {
      const { intl, dir } = LOCALE_META[locale];
      for (const [name, mail] of Object.entries(await everyEmail(locale))) {
        const all = `${mail.subject}\n${mail.text}\n${mail.html}`;
        expect(all, `${locale} ${name}`).not.toMatch(/\{\w+\}|undefined|&lt;\/?link|\[object/);
        expect(mail.html, `${locale} ${name}`).toContain(`<html lang="${intl}" dir="${dir}">`);
        expect(mail.html, `${locale} ${name}`).not.toContain("Ana <b>");
        if (locale === "en") continue;
        expect(mail.subject, `${locale} ${name}`).not.toBe(english[name].subject);
        expect(mail.html, `${locale} ${name}`).not.toContain("Travel eSIMs, installed before take-off.");
      }
    }
  });

  it("link to the pages in the same language", async () => {
    const { delay, lowData, chat, contactGuest } = await everyEmail("ja");
    expect(delay.text).toMatch(/\/ja\/contact\//);
    expect(lowData.text).toMatch(/\/ja\/account\/esims\/esim-1\//);
    expect(chat.html).toMatch(/\/ja\/\?chat=open/);
    expect(contactGuest.html).toMatch(/href="[^"]*\/ja\/faq\/"/);
    expect((await everyEmail("en")).delay.text).toMatch(/[^/]\/contact\//);
  });
});

describe("the eSIM email", () => {
  let shop: Shop;
  beforeEach(async () => {
    shop = await openShop();
    const country = await db.country.create({ data: { isoCode: "DE", slug: "germany", name: "Germany" } });
    await db.planCountry.create({ data: { planId: shop.plan.id, countryId: country.id } });
  });
  afterAll(() => db.$disconnect());

  async function deliver(order: { id: string }) {
    await shop.checkout.confirmPayment(order.id);
    while (await shop.engine.submitNext());
    await shop.delivery.sendDue();
    return shop.mails.at(-1)!;
  }

  it("follows the language a guest bought in", async () => {
    const order = await shop.pendingOrder();
    await rememberLanguage(db, order.id, "ja");
    const mail = await deliver(order);
    expect(mail.subject).toContain("eSIMのご案内");
    expect(mail.text).toContain("ドイツ · ウィークエンド");
  });

  it("otherwise follows the account, and is in English when neither is known", async () => {
    const user = await db.user.create({ data: { email: "g@avealo.test", emailVerified: true, locale: "de" } });
    expect((await deliver(await shop.pendingOrder({ userId: user.id }))).subject).toContain("Deine eSIM-Daten");
    expect((await deliver(await shop.pendingOrder())).subject).toContain("Your eSIM details");
  });

  it("still goes out on a server whose database has no languages table yet", async () => {
    await db.$executeRaw`ALTER TABLE "customer_languages" RENAME TO "customer_languages_later"`;
    try {
      const order = await shop.pendingOrder();
      await rememberLanguage(db, order.id, "ja");
      expect((await deliver(order)).subject).toContain("Your eSIM details");
    } finally {
      await db.$executeRaw`ALTER TABLE "customer_languages_later" RENAME TO "customer_languages"`;
    }
  });

  it("calls plans what the admin panel calls them in English", async () => {
    const plan = await db.plan.findFirstOrThrow({ select: planSummarySelect });
    expect((await planNames("en")).label(plan).replace(/\u00a0/g, " ")).toBe(planLabel(plan));
  });
});
