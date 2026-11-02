import { beforeEach, describe, expect, it } from "vitest";
import { captureEmails, testContainer } from "./support/container.ts";
import { resetDb, testDb } from "./support/db.ts";
import { createOrder, createPlan } from "./support/fixtures.ts";

const db = testDb();
const emails = captureEmails();
const { auth, services } = testContainer(db, { email: emails.sender });

beforeEach(async () => {
  await resetDb(db);
  emails.sent.length = 0;
});

async function signUp(email: string) {
  const res = await auth.api.signUpEmail({
    body: { email, password: "correct-horse-battery", name: "Ana" },
    asResponse: true,
  });
  expect(res.status).toBe(200);
  const body = (await res.json()) as { user: { id: string } };
  return { userId: body.user.id, token: res.headers.get("set-auth-token") };
}

async function verifyFromEmail(to: string) {
  const message = emails.sent.find((sent) => sent.to === to && /confirm/i.test(sent.subject));
  const url = message?.text.match(/https?:\/\/\S+/)?.[0];
  const token = url && new URL(url).searchParams.get("token");
  expect(token).toBeTruthy();
  const res = await auth.api.verifyEmail({ query: { token: token as string }, asResponse: true });
  expect(res.status).toBeLessThan(400);
}

describe("email/password auth", () => {
  it("issues a bearer token on sign-up that resolves to a session (mobile flow)", async () => {
    const { userId, token } = await signUp("mobile@example.com");
    expect(token).toBeTruthy();

    const session = await auth.api.getSession({
      headers: new Headers({ authorization: `Bearer ${token}` }),
    });

    expect(session?.user.id).toBe(userId);
    expect(session?.user.role).toBe("CUSTOMER");
  });

  it("sends a verification email on sign-up", async () => {
    await signUp("verify@example.com");
    expect(emails.sent.map((m) => m.to)).toContain("verify@example.com");
  });

  it("rejects an invalid bearer token", async () => {
    const session = await auth.api.getSession({
      headers: new Headers({ authorization: "Bearer not-a-real-token" }),
    });
    expect(session).toBeNull();
  });

  it("does not let a client choose its role", async () => {
    const res = await auth.api.signUpEmail({
      body: {
        email: "sneaky@example.com",
        password: "correct-horse-battery",
        name: "S",
        role: "ADMIN",
      } as never,
      asResponse: true,
    });
    if (res.ok) {
      const user = await db.user.findUniqueOrThrow({ where: { email: "sneaky@example.com" } });
      expect(user.role).toBe("CUSTOMER");
    } else {
      expect(res.status).toBe(400);
    }
  });
});

describe("guest order linking", () => {
  it("does not link guest orders while the email is unverified", async () => {
    const plan = await createPlan(db);
    const guest = await createOrder(db, { planId: plan.id, email: "guest@example.com" });

    const { userId } = await signUp("guest@example.com");

    expect((await db.order.findUniqueOrThrow({ where: { id: guest.id } })).userId).toBeNull();
    expect(await services.user.linkGuestPurchases(userId)).toEqual({ orders: 0, esims: 0 });
  });

  it("links guest orders and their eSIMs once the email is verified", async () => {
    const plan = await createPlan(db);
    const provider = await db.provider.findFirstOrThrow();
    const guest = await createOrder(db, {
      planId: plan.id,
      email: "Guest@Example.com",
      status: "COMPLETED",
    });
    const item = guest.items[0];
    if (!item) throw new Error("fixture has no item");
    await db.esim.create({
      data: {
        orderItemId: item.id,
        providerId: provider.id,
        providerEsimRef: "ref-1",
        iccid: "8900000000000000001",
        smdpAddress: "smdp.example.com",
        activationCode: "CODE",
        lpaString: "LPA:1$smdp.example.com$CODE",
      },
    });

    const { userId } = await signUp("guest@example.com");
    await verifyFromEmail("guest@example.com");

    const order = await db.order.findUniqueOrThrow({ where: { id: guest.id } });
    const esim = await db.esim.findUniqueOrThrow({ where: { orderItemId: item.id } });
    expect(order.userId).toBe(userId);
    expect(esim.userId).toBe(userId);

    // Idempotent: running again (next sign-in) changes nothing.
    expect(await services.user.linkGuestPurchases(userId)).toEqual({ orders: 0, esims: 0 });
  });
});
