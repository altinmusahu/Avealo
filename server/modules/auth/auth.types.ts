import type { z } from "zod";
import type { PublicUser } from "@/server/modules/users/user.types";
import type {
  adminLoginSchema,
  changePasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signUpSchema,
  verifyEmailSchema,
} from "./auth.schema";

export type SignUpInput = z.infer<typeof signUpSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** Where a session was created from — stored for "active sessions" views. */
export type ClientMeta = {
  ipAddress: string | null;
  userAgent: string | null;
};

export type AuthSession = {
  user: PublicUser;
  expiresAt: Date;
};

/** Returned by sign-up / login: the raw token only ever goes into the cookie. */
export type IssuedSession = AuthSession & {
  token: string;
  /** false → browser-session cookie ("keep me signed in" unticked). */
  persistent: boolean;
};

export type VerificationStatus = {
  email: string;
  /** When "resend code" unlocks; null if it already has. */
  resendAvailableAt: Date | null;
};
