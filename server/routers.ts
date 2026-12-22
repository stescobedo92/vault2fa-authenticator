import { z } from "zod";
import {
  getSessionCookieName,
  getSessionCookieOptions,
} from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import {
  buildOtpAuthUri,
  generateRandomSecret,
  isValidBase32,
  normalizeBase32,
  verifyHOTP,
  verifyTOTP,
} from "../shared/otp";

const otpAlgorithmSchema = z.enum(["SHA1", "SHA256", "SHA512"]).default("SHA1");
const otpDigitsSchema = z.union([z.literal(6), z.literal(8)]).default(6);

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(getSessionCookieName(ctx.req), {
        ...cookieOptions,
        maxAge: -1,
      });
      return {
        success: true,
      } as const;
    }),
  }),

  /**
   * Real server-side 2FA verifier router so users and developers can test
   * Vault2FA codes against an actual Express/tRPC backend following RFC 6238 / RFC 4226.
   */
  totp: router({
    generateDemoSecret: publicProcedure
      .input(
        z
          .object({
            issuer: z.string().min(1).max(60).default("My App Server"),
            accountName: z.string().min(1).max(80).default("user@myapp.com"),
            algorithm: otpAlgorithmSchema,
            digits: otpDigitsSchema,
            period: z.number().int().min(10).max(300).default(30),
          })
          .optional(),
      )
      .mutation(({ input }) => {
        const cfg = input ?? {
          issuer: "My App Server",
          accountName: "user@myapp.com",
          algorithm: "SHA1" as const,
          digits: 6 as const,
          period: 30,
        };
        const secret = generateRandomSecret(20);
        const uri = buildOtpAuthUri({
          type: "totp",
          issuer: cfg.issuer,
          accountName: cfg.accountName,
          secret,
          algorithm: cfg.algorithm,
          digits: cfg.digits,
          period: cfg.period,
          counter: 0,
        });
        return {
          secret,
          uri,
          issuer: cfg.issuer,
          accountName: cfg.accountName,
          algorithm: cfg.algorithm,
          digits: cfg.digits,
          period: cfg.period,
          serverTimeIso: new Date().toISOString(),
        };
      }),

    verify: publicProcedure
      .input(
        z.object({
          secret: z.string().min(2),
          code: z.string().min(4).max(16),
          type: z.enum(["totp", "hotp"]).default("totp"),
          algorithm: otpAlgorithmSchema,
          digits: otpDigitsSchema,
          period: z.number().int().min(10).max(300).default(30),
          window: z.number().int().min(0).max(3).default(1),
          counter: z.number().int().min(0).default(0),
        }),
      )
      .mutation(({ input }) => {
        const cleanSecret = normalizeBase32(input.secret);
        if (!isValidBase32(cleanSecret)) {
          return {
            valid: false,
            delta: null,
            matchedStep: null,
            currentStep: Math.floor(Date.now() / 1000 / input.period),
            nextCounter: null,
            serverTimestampMs: Date.now(),
            message: "The provided Base32 secret key is not valid.",
          };
        }

        const nowMs = Date.now();
        if (input.type === "hotp") {
          const res = verifyHOTP(cleanSecret, input.code, input.counter, {
            algorithm: input.algorithm,
            digits: input.digits,
            lookAhead: 5,
          });
          return {
            valid: res.valid,
            delta: res.delta,
            matchedStep: res.valid && res.delta !== null ? input.counter + res.delta : null,
            currentStep: input.counter,
            nextCounter: res.nextCounter,
            serverTimestampMs: nowMs,
            message: res.valid
              ? `HOTP code verified on server (counter offset: +${res.delta}).`
              : "Invalid HOTP code for the current counter.",
          };
        }

        const res = verifyTOTP(cleanSecret, input.code, {
          algorithm: input.algorithm,
          digits: input.digits,
          period: input.period,
          window: input.window,
          timestampMs: nowMs,
        });

        let message = "Invalid TOTP code or outside the allowed time window.";
        if (res.valid) {
          if (res.delta === 0) {
            message = "Verified on server — exact match in current window (Δ 0).";
          } else if (res.delta !== null && res.delta < 0) {
            message = `Verified on server — previous window accepted (Δ ${res.delta}, ${res.delta * input.period}s).`;
          } else if (res.delta !== null && res.delta > 0) {
            message = `Verified on server — next window accepted (Δ +${res.delta}, +${res.delta * input.period}s).`;
          }
        }

        return {
          valid: res.valid,
          delta: res.delta,
          matchedStep: res.matchedStep,
          currentStep: res.currentStep,
          nextCounter: null,
          serverTimestampMs: nowMs,
          message,
        };
      }),
  }),
});

export type AppRouter = typeof appRouter;
