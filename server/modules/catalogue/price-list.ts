import "server-only";
import { countryCode } from "./countries";
import { costToMinor } from "./pricing";
import type { SupplierBundle } from "./import";

/**
 * Reads the price list Keepgo exports as CSV ("Bundle family, Countries, Type,
 * Price (USD), Data, Validity, …, Bundle ID"). It lacks some things only the
 * API knows (identity checks, ordering method), so plans imported from it can
 * be shown but aren't sold until a live sync has confirmed them.
 */
export function readPriceList(csv: string): SupplierBundle[] {
  const [header, ...rows] = parseCsv(csv);
  const column = (name: string) => {
    const index = header?.indexOf(name) ?? -1;
    if (index < 0) throw new Error(`The price list has no "${name}" column`);
    return index;
  };
  const at = {
    name: column("Bundle family"),
    countries: column("Countries"),
    type: column("Type"),
    price: column("Price (USD)"),
    data: column("Data"),
    validity: column("Validity"),
    networks: column("Networks"),
    ip: column("IP location"),
    id: column("Bundle ID"),
  };

  const bundles = new Map<number, SupplierBundle>();
  for (const [index, row] of rows.entries()) {
    const line = index + 2;
    const id = Number(row[at.id]);
    const price = Number(row[at.price]);
    if (!Number.isInteger(id) || id <= 0) throw new Error(`Line ${line}: invalid bundle id`);
    if (!Number.isFinite(price) || price <= 0) throw new Error(`Line ${line}: invalid price`);

    const type = row[at.type];
    let bundle = bundles.get(id);
    if (!bundle) {
      const names = list(row[at.countries]);
      const codes = names.map(countryCode);
      const networks = list(row[at.networks]);
      bundle = {
        id,
        name: row[at.name],
        bundleType: type,
        isEsim: !/psim/i.test(type),
        isUnlimited: /^unlimited/i.test(type),
        hasNumber: /voice/i.test(type),
        countryCodes: codes.filter((code) => code !== null),
        unknownCountries: names.filter((_, i) => codes[i] === null),
        networks: networks.length ? { [codes.length === 1 && codes[0] ? codes[0] : "*"]: networks } : {},
        privacyIp: row[at.ip] || null,
        live: null,
        options: [],
      };
      bundles.set(id, bundle);
    }
    const dataMb = readData(row[at.data], line);
    bundle.options.push({
      dataMb,
      supplierMb: dataMb,
      validityDays: readValidity(row[at.validity], line),
      voiceMinutes: null,
      smsCount: null,
      costMinor: costToMinor(price),
    });
  }
  return [...bundles.values()];
}

const list = (value: string) => value.split(";").map((part) => part.trim()).filter(Boolean);

function readData(value: string, line: number) {
  if (/^unlimited$/i.test(value)) return null;
  const match = /^(\d+(?:\.\d+)?)\s*(MB|GB)$/i.exec(value);
  if (!match) throw new Error(`Line ${line}: unknown data amount "${value}"`);
  return Math.round(Number(match[1]) * (match[2].toUpperCase() === "GB" ? 1024 : 1));
}

function readValidity(value: string, line: number) {
  if (/^no expiry$/i.test(value)) return null;
  const match = /^(\d+) days?$/i.exec(value);
  if (!match) throw new Error(`Line ${line}: unknown validity "${value}"`);
  return Number(match[1]);
}

/** RFC 4180: quoted fields may hold commas, line breaks and doubled quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (input[i + 1] === '"') field += input[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field.trim());
      field = "";
    } else if (char === "\n") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field || row.length) {
    row.push(field.trim());
    rows.push(row);
  }
  return rows.filter((cells) => cells.some(Boolean));
}
