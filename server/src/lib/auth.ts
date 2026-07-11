import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import prisma from "../db/client.js";
import errorHandler from "../utils/errorHandler.js";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { checkUserTeamMembership } from "../utils/checkUserTeamMembership.js";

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
      const subdomain = hostname.split(".")[0]?.toLowerCase(); // Extract subdomain from host header

      if (!subdomain) {
        throw new APIError("BAD_REQUEST", {
          message:
            "Missing subdomain. Please try signing in from the application or contact support if the problem persists.",
        });
      }
      // Check if user exists and is member of the team for this subdomain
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
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  },
  trustedOrigins:
    process.env.NODE_ENV === "PRODUCTION"
      ? [
          `https://${process.env.CLIENT_DOMAIN}`,
          `https://*.${process.env.CLIENT_DOMAIN}`,
        ]
      : [
          `http://*.${process.env.CLIENT_DOMAIN}:5173`,
          `http://${process.env.CLIENT_DOMAIN}:5173`,
        ],
  advanced: {
    crossSubDomainCookies: {
      enabled: true,
      domain: `.${process.env.CLIENT_DOMAIN}`,
    },
  },
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
});
