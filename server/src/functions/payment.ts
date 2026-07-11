import prisma from "../db/client.js";
import type { Request, Response, NextFunction } from "express";
import { TryCatch } from "../middlewares/error.js";
import ErrorHandler from "../utils/errorHandler.js";
import stripe from "../config/stripe.js";
import type Stripe from "stripe";

// ──────────────── Get all plans ────────────────
export const getPlans = TryCatch(async (_req: Request, res: Response) => {
  const plans = await prisma.plan.findMany({
    orderBy: { priceMonthly: "asc" },
  });
  res.json({ success: true, plans });
});

// ──────────────── Get team subscription ────────────────
export const getSubscription = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const teamId = req.teamId;
    if (!teamId) return next(new ErrorHandler(400, "Team ID required"));

    const subscription = await prisma.subscription.findUnique({
      where: { teamId },
      include: { plan: true },
    });

    if (!subscription) {
      // Return free plan info
      const freePlan = await prisma.plan.findUnique({
        where: { type: "FREE" },
      });
      return res.json({
        success: true,
        subscription: null,
        plan: freePlan,
        isFreePlan: true,
      });
    }

    res.json({
      success: true,
      subscription,
      plan: subscription.plan,
      isFreePlan: subscription.plan.type === "FREE",
    });
  }
);

// ──────────────── Create Stripe Checkout Session ────────────────
export const createCheckoutSession = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const { planId } = req.body;
    const teamId = req.teamId;
    const user = req.user;

    if (!teamId || !user) {
      return next(new ErrorHandler(400, "Team and user info required"));
    }

    const plan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) return next(new ErrorHandler(404, "Plan not found"));
    if (!plan.stripePriceId) {
      return next(new ErrorHandler(400, "This plan cannot be purchased"));
    }

    // Check if team already has a subscription
    const existing = await prisma.subscription.findUnique({
      where: { teamId },
    });

    let customerId = existing?.stripeCustomerId;

    // Create or get Stripe customer
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: { teamId, userId: user.id },
      });
      customerId = customer.id;
    }

    const baseUrl = req.headers.origin || process.env.BETTER_AUTH_URL;

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: plan.stripePriceId, quantity: 1 }],
      success_url: `${baseUrl}/admin/settings?payment=success`,
      cancel_url: `${baseUrl}/admin/settings?payment=cancelled`,
      metadata: { teamId, planId: plan.id },
    });

    res.json({ success: true, url: session.url });
  }
);

// ──────────────── Stripe Webhook ────────────────
export const handleWebhook = async (
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const sig = req.headers["stripe-signature"] as string;
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!endpointSecret) {
    console.error("❌ STRIPE_WEBHOOK_SECRET not set");
    return res.status(500).send("Webhook secret not configured");
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err: any) {
    console.error("❌ Webhook signature verification failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const teamId = session.metadata?.teamId;
      const planId = session.metadata?.planId;

      if (teamId && planId && session.subscription) {
        // Fetch subscription details from Stripe
        const stripeSub = await stripe.subscriptions.retrieve(
          session.subscription as string
        ) as unknown as Stripe.Subscription;

        const periodEnd = (stripeSub as any).current_period_end ?? (stripeSub as any).currentPeriodEnd;

        await prisma.subscription.upsert({
          where: { teamId },
          update: {
            planId,
            status: "active",
            stripeSubscriptionId: stripeSub.id,
            stripeCustomerId: session.customer as string,
            currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
            cancelAtPeriodEnd: false,
          },
          create: {
            teamId,
            planId,
            status: "active",
            stripeSubscriptionId: stripeSub.id,
            stripeCustomerId: session.customer as string,
            currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
          },
        });
        console.log(`✅ Subscription created/updated for team ${teamId}`);
      }
      break;
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as any;
      const existing = await prisma.subscription.findUnique({
        where: { stripeSubscriptionId: subscription.id },
      });

      const periodEnd = subscription.current_period_end ?? subscription.currentPeriodEnd;
      const cancelAt = subscription.cancel_at_period_end ?? subscription.cancelAtPeriodEnd ?? false;

      if (existing) {
        await prisma.subscription.update({
          where: { id: existing.id },
          data: {
            status: subscription.status,
            currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
            cancelAtPeriodEnd: cancelAt,
          },
        });
      }
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object;
      const existing = await prisma.subscription.findUnique({
        where: { stripeSubscriptionId: subscription.id },
      });

      if (existing) {
        // Downgrade to free
        const freePlan = await prisma.plan.findUnique({
          where: { type: "FREE" },
        });
        if (freePlan) {
          await prisma.subscription.update({
            where: { id: existing.id },
            data: {
              planId: freePlan.id,
              status: "cancelled",
              stripeSubscriptionId: null,
              currentPeriodEnd: null,
              cancelAtPeriodEnd: false,
            },
          });
        }
      }
      break;
    }
  }

  res.json({ received: true });
};

// ──────────────── Cancel Subscription ────────────────
export const cancelSubscription = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const teamId = req.teamId;
    if (!teamId) return next(new ErrorHandler(400, "Team ID required"));

    const subscription = await prisma.subscription.findUnique({
      where: { teamId },
    });

    if (!subscription?.stripeSubscriptionId) {
      return next(new ErrorHandler(400, "No active subscription to cancel"));
    }

    // Cancel at period end (user keeps access until current period ends)
    await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: true,
    });

    await prisma.subscription.update({
      where: { teamId },
      data: { cancelAtPeriodEnd: true },
    });

    res.json({
      success: true,
      message: "Subscription will cancel at end of billing period",
    });
  }
);
