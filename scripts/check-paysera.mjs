// Checks the Paysera Checkout credentials in .env and which currencies the project accepts.
// Usage: node --env-file=.env scripts/check-paysera.mjs
// Read-only: it signs in and lists payment methods, nothing is created.

const API = "https://api.paysera.com";
const { PAYSERA_CLIENT_ID: id, PAYSERA_CLIENT_SECRET: secret } = process.env;

if (!id || !secret) {
  console.error("Set PAYSERA_CLIENT_ID and PAYSERA_CLIENT_SECRET in .env first.");
  process.exit(1);
}

const tokenRes = await fetch(`${API}/auth/realms/Paysera/protocol/openid-connect/token`, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret }),
});
const token = await tokenRes.json().catch(() => null);
if (!tokenRes.ok || !token?.access_token) {
  console.error(`✗ Sign-in failed (${tokenRes.status}): ${token?.error_description ?? token?.error ?? tokenRes.statusText}`);
  process.exit(1);
}
console.log(`✓ Credentials work (token valid for ${token.expires_in}s)`);

for (const currency of ["USD", "EUR"]) {
  const res = await fetch(`${API}/checkout-project/integration/v1/methods?${new URLSearchParams({ amount: "1000", currency })}`, {
    headers: { Authorization: `Bearer ${token.access_token}`, Accept: "application/json" },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    console.log(`✗ ${currency}: ${res.status} ${body?.message ?? body?.error ?? res.statusText}`);
    continue;
  }
  const methods = Array.isArray(body) ? body : (body?.items ?? body?.methods ?? body?.data ?? []);
  const names = methods.map((m) => [m.key, m.name].filter(Boolean).join(" / ")).filter(Boolean);
  console.log(
    names.length
      ? `✓ ${currency}: ${names.length} payment method(s): ${names.join(", ")}`
      : `✗ ${currency}: no payment methods accept it`,
  );
}
