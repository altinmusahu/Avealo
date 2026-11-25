import { z } from "zod";

export const orderIdParams = z.object({ id: z.string().min(1).max(64) });
