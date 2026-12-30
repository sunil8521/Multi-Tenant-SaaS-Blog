import type { Request, Response, NextFunction } from "express";
import { TryCatch } from "./error.js";
import ErrorHandler from "../utils/errorHandler.js";
import prisma from "../db/client.js";

// Enforce post limit based on plan
export const enforcePostLimit = TryCatch(
  async (req: Request, _res: Response, next: NextFunction) => {
    const teamId = req.teamId;
    if (!teamId) return next(new ErrorHandler(400, "Team ID required"));

    // 1. Get current plan limit
    const subscription = await prisma.subscription.findUnique({
      where: { teamId },
      include: { plan: true },
    });

    let postLimit = 10; // Default FREE limit
    if (subscription?.plan) {
      postLimit = subscription.plan.maxPosts;
    } else {
      const freePlan = await prisma.plan.findUnique({ where: { type: "FREE" } });
      if (freePlan) postLimit = freePlan.maxPosts;
    }

    // Unlimited if limit is -1
    if (postLimit === -1) return next();

    // 2. Count current posts
    const postCount = await prisma.post.count({
      where: { teamId },
    });

    if (postCount >= postLimit) {
      return next(
        new ErrorHandler(
          403,
          "You have reached your plan's post limit. Please upgrade your plan."
        )
      );
    }

    next();
  }
);
