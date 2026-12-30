import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import prisma from "../db/client.js";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { checkUserTeamMembership } from "../utils/checkUserTeamMembership.js";

const isProd = process.env.NODE_ENV === "PRODUCTION";
const clientDomain =
  process.env.CLIENT_DOMAIN || (isProd ? "sunilspace.me" : "blog.com");

const googleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);

const devTrustedOrigins = [
  `http://*.${clientDomain}:5173`,
  `http://${clientDomain}:5173`,
  "http://*.blog.com:5173",
  "http://blog.com:5173",
  "http://*.blogapp.tech:5173",
  "http://blogapp.tech:5173",
  "http://*.localhost:5173",
  "http://localhost:5173",
];

const prodTrustedOrigins = [
  `https://${clientDomain}`,
  `https://*.${clientDomain}`,
  "https://sunilspace.me",
  "https://*.sunilspace.me",
];

export const auth = betterAuth({
  session: {
    expiresIn: 60 * 60 * 24 * 2, // 2 days (in seconds)
    updateAge: 60 * 60 * 24, // 1 day (session refresh interval)
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") {
        return;
      }
      const { email } = ctx.body;
      const origin = ctx.request?.headers.get("origin");
      if (!origin) {
        throw new APIError("BAD_REQUEST", {
          message:
            "Missing origin header. Please try signing in from the application or contact support if the problem persists.",
        });
      }
      const url = new URL(origin);
      const hostname = url.hostname;
      const subdomain = hostname.split(".")[0]?.toLowerCase();

      if (!subdomain) {
        throw new APIError("BAD_REQUEST", {
          message:
            "Missing subdomain. Please try signing in from the application or contact support if the problem persists.",
        });
      }
      const userTeamMembership = await checkUserTeamMembership(
        email,
        subdomain
      );

      if (!userTeamMembership) {
        throw new APIError("BAD_REQUEST", {
          message:
            "You don't have access to this team. Ask your team admin or contact support.",
        });
      }
    }),
  },

  user: {
    modelName: "User",
    fields: {
      name: "fullName",
    },
    additionalFields: {
      jobTitle: {
        type: "string",
        input: true,
        required: false,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
  },
  ...(googleConfigured
    ? {
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          },
        },
      }
    : {}),
  trustedOrigins: Array.from(
    new Set(isProd ? prodTrustedOrigins : devTrustedOrigins)
  ),
  advanced: {
    crossSubDomainCookies: {
      enabled: true,
      domain: `.${clientDomain}`,
    },
  },
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
});
