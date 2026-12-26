import { config } from "dotenv";

// The same files, in the same order, as the website reads. Variables that are already set win.
const mode = process.env.NODE_ENV === "production" ? "production" : "development";
config({ path: [`.env.${mode}.local`, ".env.local", `.env.${mode}`, ".env"], quiet: true });
