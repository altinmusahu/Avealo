"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ApiError } from "@/lib/api";
import { ADMIN_PATHS } from "@/lib/admin/url";
import styles from "@/styles/admin/ui.module.css";
import { Dialog, firstError, useAdminAction } from "./actions";
import { PlusIcon } from "./icons";

const CURRENCIES = ["EUR", "USD", "GBP", "CHF"] as const;
const SYMBOL: Record<string, string> = { EUR: "€", USD: "$", GBP: "£", CHF: "CHF" };

/** "12.50" → 1250; blank → null; invalid → NaN (caught by the server's validation). */
function toMinor(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim().replace(",", ".");
  if (text === "") return null;
  return Math.round(Number(text) * 100);
}

function toInt(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text === "" ? null : Number(text);
}

function FieldError({ error, field }: { error: ApiError | null; field: string }) {
  const message = firstError(error, field);
  return message ? <span className={styles.fieldError}>{message}</span> : null;
}

// ─── Create order ────────────────────────────────────────────────────────────

export type PlanOption = { id: string; label: string };

export function CreateOrderButton({
  plans,
  email,
  label = "Create order",
  block,
}: {
  plans: PlanOption[];
  email?: string;
  label?: string;
  block?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const { run, pending } = useAdminAction();
  const router = useRouter();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run<{ id: string; orderNumber: string }>("/admin/orders", {
      body: { email: form.get("email"), planId: form.get("planId"), currency: form.get("currency") },
      success: (order) => `${order.orderNumber} created`,
    });
    if (!result.ok) return setError(result.error);
    setOpen(false);
    router.push(`${ADMIN_PATHS.orders}?id=${result.data.id}`);
  }

  return (
    <>
      <button
        type="button"
        className={`${styles.btn} ${styles.primary} ${block ? styles.block : ""}`}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {!block && <PlusIcon />}
        {label}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Create order">
        <p className={styles.dialogText}>
          A complimentary order — no charge — for support credits, replacements and partners. It goes into the
          fulfilment queue like any paid order.
        </p>
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <label className={styles.field}>
            Customer email
            <input
              className={styles.input}
              name="email"
              type="email"
              defaultValue={email}
              required
              aria-invalid={Boolean(firstError(error, "email"))}
            />
            <FieldError error={error} field="email" />
          </label>
          <label className={styles.field}>
            Plan
            <select className={styles.input} name="planId" required defaultValue="">
              <option value="" disabled>
                Choose a plan…
              </option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.label}
                </option>
              ))}
            </select>
            <FieldError error={error} field="planId" />
          </label>
          <label className={styles.field}>
            Currency
            <select className={styles.input} name="currency" defaultValue="EUR">
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div className={styles.dialogActions}>
            <button type="button" className={styles.btn} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className={`${styles.btn} ${styles.primary}`} disabled={pending}>
              {pending ? "Creating…" : "Create order"}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

// ─── Refund ──────────────────────────────────────────────────────────────────

export function RefundButton({
  orderId,
  orderNumber,
  refundableMinor,
  currency,
}: {
  orderId: string;
  orderNumber: string;
  refundableMinor: number;
  currency: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const { run, pending } = useAdminAction();
  const max = (refundableMinor / 100).toFixed(2);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run(`/admin/orders/${orderId}/refund`, {
      body: { amountMinor: toMinor(form.get("amount")), reason: form.get("reason") },
      success: "Refund sent to Paysera",
    });
    if (!result.ok) return setError(result.error);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className={styles.btn}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Refund…
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Refund ${orderNumber}`}>
        <p className={styles.dialogText}>
          Refunds go back to the customer through Paysera, once per payment. Up to {SYMBOL[currency] ?? currency}
          {max} can be refunded. This can’t be undone.
        </p>
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <label className={styles.field}>
            Amount
            <span className={styles.affix}>
              <span>{SYMBOL[currency] ?? currency}</span>
              <input
                className={styles.input}
                name="amount"
                inputMode="decimal"
                defaultValue={max}
                aria-invalid={Boolean(firstError(error, "amountMinor"))}
              />
            </span>
            <FieldError error={error} field="amountMinor" />
          </label>
          <label className={styles.field}>
            Reason
            <select className={styles.input} name="reason" defaultValue="requested_by_customer">
              <option value="requested_by_customer">Requested by customer</option>
              <option value="duplicate">Duplicate</option>
              <option value="fraudulent">Fraudulent</option>
            </select>
          </label>
          <div className={styles.dialogActions}>
            <button type="button" className={styles.btn} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className={`${styles.btn} ${styles.danger}`} disabled={pending}>
              {pending ? "Refunding…" : "Refund"}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

// ─── Delete user ─────────────────────────────────────────────────────────────

export function DeleteUserButton({ userId, email }: { userId: string; email: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const { run, pending } = useAdminAction();
  const router = useRouter();

  async function onDelete() {
    const result = await run(`/admin/customers/${userId}`, { method: "DELETE", success: `${email} deleted` });
    if (!result.ok) return;
    setOpen(false);
    router.replace(ADMIN_PATHS.customers);
  }

  return (
    <>
      <button type="button" className={`${styles.btn} ${styles.danger}`} onClick={() => setOpen(true)}>
        Delete user
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete this user?">
        <p className={styles.dialogText}>
          The account, its sign-ins, sessions and devices are deleted. Orders and eSIMs are kept for bookkeeping
          but no longer linked to anyone. This can’t be undone.
        </p>
        <label className={styles.field}>
          Type <span className={styles.mono}>{email}</span> to confirm
          <input className={styles.input} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </label>
        <div className={styles.dialogActions}>
          <button type="button" className={styles.btn} onClick={() => setOpen(false)}>
            Keep user
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.danger}`}
            disabled={pending || typed.trim().toLowerCase() !== email.toLowerCase()}
            onClick={onDelete}
          >
            {pending ? "Deleting…" : "Delete user"}
          </button>
        </div>
      </Dialog>
    </>
  );
}

// ─── Plan prices ─────────────────────────────────────────────────────────────

export function PlanPriceEditor({
  planId,
  prices,
  costMinor,
  archived,
}: {
  planId: string;
  prices: Partial<Record<string, number>>;
  costMinor: number;
  archived: boolean;
}) {
  const [eur, setEur] = useState(prices.EUR !== undefined ? (prices.EUR / 100).toFixed(2) : "");
  const [error, setError] = useState<ApiError | null>(null);
  const { run, pending } = useAdminAction();

  const eurMinor = toMinor(eur);
  const margin = eurMinor && eurMinor > 0 ? Math.round(((eurMinor - costMinor) / eurMinor) * 100) : null;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(CURRENCIES.map((c) => [c, toMinor(form.get(c))]));
    if (body.EUR === null) {
      return setError({ code: "VALIDATION_ERROR", message: "", fieldErrors: { EUR: ["The EUR price is required"] } });
    }
    const result = await run(`/admin/plans/${planId}`, {
      method: "PATCH",
      body: { prices: body },
      success: "Prices saved",
    });
    setError(result.ok ? null : result.error);
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <div>
        <p className={styles.label}>Prices by currency</p>
        <div className={styles.row}>
          {CURRENCIES.map((currency) => (
            <label key={currency} className={styles.field}>
              {currency}
              <span className={styles.affix}>
                <span>{SYMBOL[currency]}</span>
                <input
                  className={styles.input}
                  name={currency}
                  inputMode="decimal"
                  style={currency === "CHF" ? { paddingLeft: 48 } : undefined}
                  defaultValue={prices[currency] !== undefined ? (prices[currency]! / 100).toFixed(2) : ""}
                  onChange={currency === "EUR" ? (e) => setEur(e.target.value) : undefined}
                  placeholder="—"
                  aria-invalid={Boolean(firstError(error, currency))}
                />
              </span>
              <FieldError error={error} field={currency} />
            </label>
          ))}
        </div>
        <p className={styles.hint} style={{ marginTop: 8 }}>
          Leave a currency blank to stop selling in it. EUR is required.
        </p>
      </div>

      <div className={styles.row}>
        <div className={styles.stat}>
          <small>Provider cost</small>
          <strong>€{(costMinor / 100).toFixed(2)}</strong>
        </div>
        <div className={styles.stat} style={{ background: margin !== null && margin < 50 ? "var(--danger-soft)" : "var(--green-soft)" }}>
          <small>Margin (EUR)</small>
          <strong style={{ color: margin !== null && margin < 50 ? "var(--danger-deep)" : "var(--green-ink)" }}>
            {margin === null ? "—" : `${margin}%`}
          </strong>
        </div>
      </div>

      <div className={styles.buttonGrid} style={{ gridTemplateColumns: "1.6fr 1fr" }}>
        <button type="submit" className={`${styles.btn} ${styles.primary}`} disabled={pending}>
          {pending ? "Saving…" : "Save prices"}
        </button>
        <ArchiveToggle planId={planId} archived={archived} />
      </div>
    </form>
  );
}

function ArchiveToggle({ planId, archived }: { planId: string; archived: boolean }) {
  const { run, pending } = useAdminAction();
  return (
    <button
      type="button"
      className={styles.btn}
      disabled={pending}
      title={archived ? "Put the plan back on sale" : "Stop selling this plan; past orders are kept"}
      onClick={() =>
        run(`/admin/plans/${planId}`, {
          method: "PATCH",
          body: { archived: !archived },
          success: archived ? "Plan restored" : "Plan archived",
        })
      }
    >
      {archived ? "Restore" : "Archive"}
    </button>
  );
}

// ─── New plan ────────────────────────────────────────────────────────────────

export function NewPlanButton({ providers }: { providers: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [coverage, setCoverage] = useState("COUNTRY");
  const { run, pending } = useAdminAction();
  const router = useRouter();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const unlimited = form.get("unlimited") === "on";
    const gb = String(form.get("dataGb") ?? "").trim();
    const result = await run<{ id: string; slug: string }>("/admin/plans", {
      body: {
        slug: form.get("slug"),
        tier: form.get("tier"),
        coverage: form.get("coverage"),
        // Omitted (not null) when blank, so the server asks for it instead of reading "unlimited".
        dataMb: unlimited ? null : gb === "" ? undefined : Math.round(Number(gb) * 1024),
        validityDays: toInt(form.get("validityDays")),
        providerId: form.get("providerId"),
        providerPackageCode: form.get("providerPackageCode"),
        costMinor: toMinor(form.get("cost")),
        eurPriceMinor: toMinor(form.get("price")),
        countryCodes: String(form.get("countries") ?? "")
          .split(/[\s,]+/)
          .filter(Boolean),
        isFeatured: form.get("isFeatured") === "on",
      },
      success: (plan) => `${plan.slug} created`,
    });
    if (!result.ok) return setError(result.error);
    setOpen(false);
    router.push(`${ADMIN_PATHS.plans}?id=${result.data.id}`);
  }

  return (
    <>
      <button
        type="button"
        className={`${styles.btn} ${styles.primary}`}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <PlusIcon />
        New plan
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="New plan" wide>
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          {error && error.code !== "VALIDATION_ERROR" && <p className={styles.alert}>{error.message}</p>}
          <label className={styles.field}>
            Slug
            <input className={styles.input} name="slug" placeholder="ch-explorer-5gb" aria-invalid={Boolean(firstError(error, "slug"))} />
            <FieldError error={error} field="slug" />
          </label>
          <div className={styles.row}>
            <label className={styles.field}>
              Tier
              <select className={styles.input} name="tier" defaultValue="EXPLORER">
                <option value="WEEKEND">Weekend</option>
                <option value="EXPLORER">Explorer</option>
                <option value="NOMAD">Nomad</option>
              </select>
            </label>
            <label className={styles.field}>
              Coverage
              <select className={styles.input} name="coverage" value={coverage} onChange={(e) => setCoverage(e.target.value)}>
                <option value="COUNTRY">Country</option>
                <option value="REGIONAL">Regional</option>
                <option value="GLOBAL">Global</option>
              </select>
            </label>
          </div>
          <label className={styles.field}>
            {coverage === "COUNTRY" ? "Country (ISO code)" : "Countries (ISO codes)"}
            <input
              className={styles.input}
              name="countries"
              placeholder={coverage === "COUNTRY" ? "CH" : "CH, IT, FR, DE"}
              aria-invalid={Boolean(firstError(error, "countryCodes"))}
            />
            <span className={styles.hint}>
              {coverage === "GLOBAL" ? "Optional for global plans." : "Separate codes with commas or spaces."}
            </span>
            <FieldError error={error} field="countryCodes" />
          </label>
          <div className={styles.row}>
            <label className={styles.field}>
              Data (GB)
              <input className={styles.input} name="dataGb" inputMode="decimal" placeholder="5" aria-invalid={Boolean(firstError(error, "dataMb"))} />
              <FieldError error={error} field="dataMb" />
            </label>
            <label className={styles.field}>
              Validity (days)
              <input className={styles.input} name="validityDays" inputMode="numeric" placeholder="30" aria-invalid={Boolean(firstError(error, "validityDays"))} />
              <FieldError error={error} field="validityDays" />
            </label>
          </div>
          <label className={styles.check}>
            <input type="checkbox" name="unlimited" /> Unlimited data
          </label>
          <div className={styles.row}>
            <label className={styles.field}>
              Provider
              <select className={styles.input} name="providerId" defaultValue="" aria-invalid={Boolean(firstError(error, "providerId"))}>
                <option value="" disabled>
                  Choose…
                </option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <FieldError error={error} field="providerId" />
            </label>
            <label className={styles.field}>
              Package code
              <input className={styles.input} name="providerPackageCode" placeholder="CH-5G-30D" aria-invalid={Boolean(firstError(error, "providerPackageCode"))} />
              <FieldError error={error} field="providerPackageCode" />
            </label>
          </div>
          <div className={styles.row}>
            <label className={styles.field}>
              Provider cost
              <span className={styles.affix}>
                <span>€</span>
                <input className={styles.input} name="cost" inputMode="decimal" placeholder="6.20" aria-invalid={Boolean(firstError(error, "costMinor"))} />
              </span>
              <FieldError error={error} field="costMinor" />
            </label>
            <label className={styles.field}>
              Price (EUR)
              <span className={styles.affix}>
                <span>€</span>
                <input className={styles.input} name="price" inputMode="decimal" placeholder="14.00" aria-invalid={Boolean(firstError(error, "eurPriceMinor"))} />
              </span>
              <FieldError error={error} field="eurPriceMinor" />
            </label>
          </div>
          <label className={styles.check}>
            <input type="checkbox" name="isFeatured" /> Featured on the storefront
          </label>
          <p className={styles.hint}>Add USD, GBP and CHF prices from the plan’s panel after creating it.</p>
          <div className={styles.dialogActions}>
            <button type="button" className={styles.btn} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className={`${styles.btn} ${styles.primary}`} disabled={pending}>
              {pending ? "Creating…" : "Create plan"}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

// ─── New coupon ──────────────────────────────────────────────────────────────

export function CouponForm() {
  const [type, setType] = useState<"percent" | "amount">("percent");
  const [error, setError] = useState<ApiError | null>(null);
  const { run, pending } = useAdminAction();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const raw = String(form.get("value") ?? "").trim();
    const value = raw === "" ? undefined : type === "percent" ? Number(raw) : toMinor(raw);
    const result = await run<{ code: string }>("/admin/coupons", {
      body: {
        code: form.get("code"),
        type,
        value,
        maxRedemptions: toInt(form.get("maxRedemptions")),
        expiresOn: String(form.get("expiresOn") ?? "") || null,
      },
      success: (coupon) => `${coupon.code} created`,
    });
    if (!result.ok) return setError(result.error);
    setError(null);
    formEl.reset();
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      {error && error.code !== "VALIDATION_ERROR" && <p className={styles.alert}>{error.message}</p>}
      <label className={styles.field}>
        Code
        <input
          className={styles.input}
          name="code"
          placeholder="WINTER25"
          style={{ textTransform: "uppercase" }}
          aria-invalid={Boolean(firstError(error, "code"))}
        />
        <span className={styles.hint}>Customers type this at checkout. Must be unique.</span>
        <FieldError error={error} field="code" />
      </label>
      <div className={styles.field}>
        Discount type
        <div className={styles.segmented} role="radiogroup" style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
          {(["percent", "amount"] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={type === option}
              aria-current={type === option ? "page" : undefined}
              onClick={() => setType(option)}
            >
              {option === "percent" ? "Percentage" : "Fixed amount"}
            </button>
          ))}
        </div>
      </div>
      <label className={styles.field}>
        {type === "percent" ? "Percent off" : "Amount off (EUR)"}
        <span className={styles.affix}>
          <span>{type === "percent" ? "%" : "€"}</span>
          <input
            className={styles.input}
            name="value"
            inputMode="decimal"
            placeholder={type === "percent" ? "20" : "5.00"}
            aria-invalid={Boolean(firstError(error, "value"))}
          />
        </span>
        <span className={styles.hint}>{type === "percent" ? "Between 1 and 100." : "Taken off the order total."}</span>
        <FieldError error={error} field="value" />
      </label>
      <div className={styles.row}>
        <label className={styles.field}>
          Max redemptions
          <input className={styles.input} name="maxRedemptions" inputMode="numeric" placeholder="Unlimited" />
          <FieldError error={error} field="maxRedemptions" />
        </label>
        <label className={styles.field}>
          Expires
          <input className={styles.input} name="expiresOn" type="date" />
          <FieldError error={error} field="expiresOn" />
        </label>
      </div>
      <button type="submit" className={`${styles.btn} ${styles.primary} ${styles.block}`} disabled={pending}>
        {pending ? "Creating…" : "Create coupon"}
      </button>
    </form>
  );
}
