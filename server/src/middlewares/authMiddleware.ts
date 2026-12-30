import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import type { NextFunction, Request, Response } from "express";
import { TryCatch } from "./error.js";
import ErrorHandler from "../utils/errorHandler.js";
import prisma from "../db/client.js";

export interface TUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null | undefined;
  createdAt: Date;
  updatedAt: Date;
  jobTitle?: string | null | undefined;
}
declare global {
  namespace Express {
    interface Request {
      user?: TUser | null;
      role?: string;
      teamId?: string;
      subdomain?: string;
      teamName?: string;
    }
  }
}

function extractSubdomainFromHeader(headerValue?: string): string | null {
  if (!headerValue) return null;
  try {
    const url = new URL(headerValue);
    const hostParts = url.hostname.split(".");
    if (url.hostname.endsWith(".localhost") && hostParts.length >= 2) {
      return hostParts[0] || null;
    }
    if (hostParts.length > 2) {
      return hostParts[0] || null;
    }
  } catch {
    return null;
  }
  return null;
}

export const optionalAuthMiddleware = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (session?.user) {
      req.user = session.user;
    }
  } catch {
    // Public routes proceed even if session lookup fails
  }
  next();
};

export const authMiddleware = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    // 1️⃣ Get BetterAuth session
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session || !session.user) {
      return next(new ErrorHandler(401, "Unauthorized"));
    }
    // 2️⃣ Extract user info
    const user = session.user;
    const email = user.email;

    // 3️⃣ Extract subdomain from Origin (or Referer fallback)
    const origin = req.headers.origin || req.headers.referer || "";
    const subdomain = extractSubdomainFromHeader(origin);

    if (!subdomain) {
      return next(new ErrorHandler(400, "Missing or invalid subdomain"));
    }

    // 4️⃣ Check team membership
    const membership = await prisma.teamMember.findFirst({
      where: {
        user: { email },
        team: { subdomain },
      },
      select: {
        role: true,
        teamId: true,
        team: { select: { id: true, name: true, subdomain: true } },
      },
    });

    if (!membership) {
      return next(
        new ErrorHandler(403, "Access denied: Not part of this team")
      );
    }

    // 5️⃣ Attach info for later use
    req.user = user;
    req.role = membership.role;
    req.teamId = membership.teamId;
    req.teamName = membership.team.name;
    req.subdomain = subdomain;

    next();
  }
);
