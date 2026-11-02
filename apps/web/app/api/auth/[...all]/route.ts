import { getContainer } from "@route66/core";
import { toNextJsHandler } from "better-auth/next-js";

// Built on first request (not at import) so `next build` does not need runtime secrets.
let handlers: ReturnType<typeof toNextJsHandler> | undefined;
const auth = () => (handlers ??= toNextJsHandler(getContainer().auth));

export const GET = (req: Request) => auth().GET(req);
export const POST = (req: Request) => auth().POST(req);
