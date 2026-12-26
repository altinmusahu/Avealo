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
          Free for the customer, for support credits, replacements and partners. The eSIM is bought from Keepgo
          right away, so its cost comes off our balance.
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
            <select className={styles.input} name="currency" defaultValue="USD">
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

// ─── Plan price ──────────────────────────────────────────────────────────────

const usd = (minor: number) => `$${(minor / 100).toFixed(2)}`;
/** "20" (percent) → 2000 basis points; blank → null. The same hundredfold as cents. */
const toBps = toMinor;

export function PlanPriceEditor({
  planId,
  priceMinor,
  overrideMinor,
  costMinor,
  allowBelowCost,
  bundle,
  shopMarkupBps,
  archived,
}: {
  planId: string;
  priceMinor: number | null;
  overrideMinor: number | null;
  costMinor: number;
  allowBelowCost: boolean;
  bundle: { name: string; markupBps: number | null };
  shopMarkupBps: number;
  archived: boolean;
}) {
  const [error, setError] = useState<ApiError | null>(null);
  const { run, pending } = useAdminAction();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const bundleMarkupBps = toBps(form.get("markup"));
    const result = await run(`/admin/plans/${planId}`, {
      method: "PATCH",
      body: {
        priceOverrideMinor: toMinor(form.get("price")),
        allowBelowCost: form.get("allowBelowCost") === "on",
        // Sent only when changed: it moves the prices of the whole bundle.
        ...(bundleMarkupBps !== bundle.markupBps && { bundleMarkupBps }),
      },
      success: "Price saved",
    });
    setError(result.ok ? null : result.error);
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <div className={styles.row}>
        <div className={styles.stat}>
          <small>Keepgo cost</small>
          <strong>{usd(costMinor)}</strong>
        </div>
        <div className={styles.stat} style={{ background: "var(--green-soft)" }}>
          <small>Selling at</small>
          <strong style={{ color: "var(--green-ink)" }}>{priceMinor === null ? "—" : usd(priceMinor)}</strong>
        </div>
      </div>
      <label className={styles.field}>
        Fixed price (USD)
        <span className={styles.affix}>
          <span>$</span>
          <input
            className={styles.input}
            name="price"
            inputMode="decimal"
            placeholder="Cost plus markup"
            defaultValue={overrideMinor === null ? "" : (overrideMinor / 100).toFixed(2)}
            aria-invalid={Boolean(firstError(error, "priceOverrideMinor"))}
          />
        </span>
        <span className={styles.hint}>Leave blank to follow Keepgo’s cost automatically.</span>
        <FieldError error={error} field="priceOverrideMinor" />
      </label>
      <label className={styles.field}>
        Markup for all of “{bundle.name}”
        <span className={styles.affix}>
          <span>%</span>
          <input
            className={styles.input}
            name="markup"
            inputMode="decimal"
            placeholder={`${shopMarkupBps / 100} (shop default)`}
            defaultValue={bundle.markupBps === null ? "" : bundle.markupBps / 100}
            aria-invalid={Boolean(firstError(error, "bundleMarkupBps"))}
          />
        </span>
        <FieldError error={error} field="bundleMarkupBps" />
      </label>
      <label className={styles.check}>
        <input type="checkbox" name="allowBelowCost" defaultChecked={allowBelowCost} /> Sell even at a loss
      </label>

      <div className={styles.buttonGrid} style={{ gridTemplateColumns: "1.6fr 1fr" }}>
        <button type="submit" className={`${styles.btn} ${styles.primary}`} disabled={pending}>
          {pending ? "Saving…" : "Save price"}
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

// ─── Shop settings ───────────────────────────────────────────────────────────

export type SettingsValues = {
  markupBps: number;
  paymentFeeBps: number;
  paymentFeeMinor: number;
  lowBalanceMinor: number;
  alertEmail: string | null;
};

export function SettingsButton({ settings }: { settings: SettingsValues }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const { run, pending } = useAdminAction();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run<{ repriced: number }>("/admin/settings", {
      method: "PATCH",
      body: {
        markupBps: toBps(form.get("markup")),
        paymentFeeBps: toBps(form.get("feePercent")),
        paymentFeeMinor: toMinor(form.get("feeFixed")),
        lowBalanceMinor: toMinor(form.get("lowBalance")),
        alertEmail: String(form.get("alertEmail") ?? "").trim() || null,
      },
      success: (data) => `Settings saved, ${data.repriced} ${data.repriced === 1 ? "price" : "prices"} changed`,
    });
    if (!result.ok) return setError(result.error);
    setOpen(false);
  }

  const field = (name: string, label: string, unit: string, value: string, errorField: string, hint?: string) => (
    <label className={styles.field}>
      {label}
      <span className={styles.affix}>
        <span>{unit}</span>
        <input className={styles.input} name={name} inputMode="decimal" defaultValue={value} aria-invalid={Boolean(firstError(error, errorField))} />
      </span>
      {hint && <span className={styles.hint}>{hint}</span>}
      <FieldError error={error} field={errorField} />
    </label>
  );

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
        Pricing &amp; alerts
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Pricing & alerts">
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          {field("markup", "Markup on Keepgo’s cost", "%", String(settings.markupBps / 100), "markupBps", "Every price without its own rule is recalculated when you save.")}
          <div className={styles.row}>
            {field("feePercent", "Payment fee", "%", String(settings.paymentFeeBps / 100), "paymentFeeBps")}
            {field("feeFixed", "plus per payment", "$", (settings.paymentFeeMinor / 100).toFixed(2), "paymentFeeMinor")}
          </div>
          <p className={styles.hint}>What Paysera keeps of each sale. Plans that would sell at a loss after it are taken off sale.</p>
          {field("lowBalance", "Alert when the Keepgo balance is below", "$", (settings.lowBalanceMinor / 100).toFixed(2), "lowBalanceMinor")}
          <label className={styles.field}>
            Send alerts to
            <input className={styles.input} name="alertEmail" type="email" placeholder="The support inbox" defaultValue={settings.alertEmail ?? ""} aria-invalid={Boolean(firstError(error, "alertEmail"))} />
            <FieldError error={error} field="alertEmail" />
          </label>
          <div className={styles.dialogActions}>
            <button type="button" className={styles.btn} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className={`${styles.btn} ${styles.primary}`} disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

// ─── Actions that need an answer first ───────────────────────────────────────

/** A button whose dialog asks for one text (a reason, an ICCID) before posting. */
export function PromptButton({
  endpoint,
  method,
  body,
  field,
  label,
  title,
  text,
  inputLabel,
  success,
  danger,
  checkbox,
}: {
  endpoint: string;
  method?: "POST" | "PATCH";
  body: Record<string, unknown>;
  /** Name the text is sent under. */
  field: string;
  label: string;
  title: string;
  text: string;
  inputLabel: string;
  success: string;
  danger?: boolean;
  checkbox?: { field: string; label: string };
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const { run, pending } = useAdminAction();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run(endpoint, {
      method,
      body: { ...body, [field]: form.get(field), ...(checkbox && { [checkbox.field]: form.get(checkbox.field) === "on" }) },
      success,
    });
    if (!result.ok) return setError(result.error);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className={`${styles.btn} ${styles.small}`}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {label}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <p className={styles.dialogText}>{text}</p>
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <label className={styles.field}>
            {inputLabel}
            <input className={styles.input} name={field} required autoComplete="off" aria-invalid={Boolean(firstError(error, field))} />
            <FieldError error={error} field={field} />
          </label>
          {checkbox && (
            <label className={styles.check}>
              <input type="checkbox" name={checkbox.field} /> {checkbox.label}
            </label>
          )}
          <div className={styles.dialogActions}>
            <button type="button" className={styles.btn} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className={`${styles.btn} ${danger ? styles.danger : styles.primary}`} disabled={pending}>
              {pending ? "Working…" : label.replace("…", "")}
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
