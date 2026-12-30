import prisma from "../db/client.js";
import type { Request, Response, NextFunction } from "express";
import { TryCatch } from "../middlewares/error.js";
import ErrorHandler from "../utils/errorHandler.js";
import { getStripe } from "../config/stripe.js";
import type Stripe from "stripe";

async function ensureDefaultPlans() {
  const count = await prisma.plan.count();
  if (count > 0) return;

  const proPriceId = process.env.STRIPE_PRO_PRICE_ID || null;
  const enterprisePriceId = process.env.STRIPE_ENTERPRISE_PRICE_ID || null;

  await prisma.plan.createMany({
    data: [
      {
        name: "Free",
        type: "FREE",
        priceMonthly: 0,
        stripePriceId: null,
        maxMembers: 3,
        maxPosts: 10,
        storageLimitMb: 50,
        features: ["basic_blog", "comments"],
      },
      {
        name: "Pro",
        type: "PRO",
        priceMonthly: 999,
        stripePriceId: proPriceId,
        maxMembers: 10,
        maxPosts: 100,
        storageLimitMb: 500,
        features: [
          "basic_blog",
          "comments",
          "custom_domain",
          "analytics",
          "priority_support",
        ],
      },
      {
        name: "Enterprise",
        type: "ENTERPRISE",
        priceMonthly: 2999,
        stripePriceId: enterprisePriceId,
        maxMembers: 50,
        maxPosts: -1,
        storageLimitMb: 5000,
        features: [
          "basic_blog",
          "comments",
          "custom_domain",
          "analytics",
          "priority_support",
          "api_access",
          "white_label",
        ],
      },
    ],
    skipDuplicates: true,
  });
}

function getStripePeriodEnd(subscription: Stripe.Subscription): Date | null {
  const rawPeriodEnd =
    (subscription as unknown as { current_period_end?: number }).current_period_end ??
    subscription.items?.data?.[0]?.current_period_end;
  return rawPeriodEnd ? new Date(rawPeriodEnd * 1000) : null;
}

// ──────────────── Get all plans ────────────────
export const getPlans = TryCatch(async (_req: Request, res: Response) => {
  await ensureDefaultPlans();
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

    await ensureDefaultPlans();

    const subscription = await prisma.subscription.findUnique({
      where: { teamId },
      include: { plan: true },
    });

    if (!subscription) {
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
    const { planId } = req.body as { planId?: string };
    const teamId = req.teamId;
    const user = req.user;

    if (!teamId || !user) {
      return next(new ErrorHandler(400, "Team and user info required"));
    }
    if (!planId) {
      return next(new ErrorHandler(400, "Plan ID is required"));
    }

    const plan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) return next(new ErrorHandler(404, "Plan not found"));

    if (plan.type === "FREE" || plan.priceMonthly <= 0) {
      return next(new ErrorHandler(400, "Free plan does not require checkout"));
    }

    const stripe = getStripe();

    const existing = await prisma.subscription.findUnique({
      where: { teamId },
    });

    let customerId = existing?.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: { teamId, userId: user.id },
      });
      customerId = customer.id;
    }

    const baseUrl =
      req.headers.origin ||
      `${process.env.CLIENT_PROTOCOL || "http"}://${req.subdomain}.${process.env.CLIENT_DOMAIN || "blog.com"}`;

    const configuredPriceId =
      plan.stripePriceId ||
      (plan.type === "PRO"
        ? process.env.STRIPE_PRO_PRICE_ID
        : process.env.STRIPE_ENTERPRISE_PRICE_ID);

    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = configuredPriceId
      ? { price: configuredPriceId, quantity: 1 }
      : {
          price_data: {
            currency: "usd",
            product_data: {
              name: `TeamBlog ${plan.name} Plan`,
              description: `${plan.name} monthly subscription`,
            },
            unit_amount: plan.priceMonthly,
            recurring: { interval: "month" },
          },
          quantity: 1,
        };

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [lineItem],
      success_url: `${baseUrl}/admin/settings?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/admin/settings?payment=cancelled`,
      metadata: { teamId, planId: plan.id },
    });

    res.json({ success: true, url: session.url, sessionId: session.id });
  }
);

// ──────────────── Confirm Checkout Session (local & redirect fallback) ────────────────
export const confirmCheckoutSession = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const { sessionId } = req.body as { sessionId?: string };
    const teamId = req.teamId;

    if (!teamId || !sessionId) {
      return next(new ErrorHandler(400, "Team ID and sessionId are required"));
    }

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.metadata?.teamId && session.metadata.teamId !== teamId) {
      return next(new ErrorHandler(403, "Session does not belong to this team"));
    }

    const planId = session.metadata?.planId;
    if (!planId || !session.subscription) {
      return next(new ErrorHandler(400, "Checkout session is missing subscription details"));
    }

    if (session.payment_status !== "paid" && session.status !== "complete") {
      return next(new ErrorHandler(400, "Checkout payment has not completed yet"));
    }

    const stripeSub = await stripe.subscriptions.retrieve(
      session.subscription as string
    );
    const periodEnd = getStripePeriodEnd(stripeSub);

    const subscription = await prisma.subscription.upsert({
      where: { teamId },
      update: {
        planId,
        status: stripeSub.status || "active",
        stripeSubscriptionId: stripeSub.id,
        stripeCustomerId: session.customer as string,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: stripeSub.cancel_at_period_end ?? false,
      },
      create: {
        teamId,
        planId,
        status: stripeSub.status || "active",
        stripeSubscriptionId: stripeSub.id,
        stripeCustomerId: session.customer as string,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: stripeSub.cancel_at_period_end ?? false,
      },
      include: { plan: true },
    });

    res.json({
      success: true,
      message: "Subscription activated",
      subscription,
      plan: subscription.plan,
    });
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

  let event: Stripe.Event;
  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err: any) {
    console.error("❌ Webhook signature verification failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const teamId = session.metadata?.teamId;
      const planId = session.metadata?.planId;

      if (teamId && planId && session.subscription) {
        const stripe = getStripe();
        const stripeSub = await stripe.subscriptions.retrieve(
          session.subscription as string
        );
        const periodEnd = getStripePeriodEnd(stripeSub);

        await prisma.subscription.upsert({
          where: { teamId },
          update: {
            planId,
            status: "active",
            stripeSubscriptionId: stripeSub.id,
            stripeCustomerId: session.customer as string,
            currentPeriodEnd: periodEnd,
            cancelAtPeriodEnd: false,
          },
          create: {
            teamId,
            planId,
            status: "active",
            stripeSubscriptionId: stripeSub.id,
            stripeCustomerId: session.customer as string,
            currentPeriodEnd: periodEnd,
          },
        });
        console.log(`✅ Subscription created/updated for team ${teamId}`);
      }
      break;
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;
      const existing = await prisma.subscription.findUnique({
        where: { stripeSubscriptionId: subscription.id },
      });

      if (existing) {
        await prisma.subscription.update({
          where: { id: existing.id },
          data: {
            status: subscription.status,
            currentPeriodEnd: getStripePeriodEnd(subscription),
            cancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,
          },
        });
      }
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const existing = await prisma.subscription.findUnique({
        where: { stripeSubscriptionId: subscription.id },
      });

      if (existing) {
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

    const stripe = getStripe();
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

// ──────────────── Get Team Invoices ────────────────
export const getInvoices = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const teamId = req.teamId;
    if (!teamId) return next(new ErrorHandler(400, "Team ID required"));

    const subscription = await prisma.subscription.findUnique({
      where: { teamId },
      include: { plan: true },
    });

    if (!subscription?.stripeCustomerId || !process.env.STRIPE_SECRET_KEY) {
      return res.json({ success: true, invoices: [] });
    }

    const stripe = getStripe();
    const stripeInvoices = await stripe.invoices.list({
      customer: subscription.stripeCustomerId,
      limit: 10,
    });

    const invoices = stripeInvoices.data.map((inv) => ({
      id: inv.id,
      date: new Date((inv.created || 0) * 1000).toISOString(),
      amountPaid: inv.amount_paid,
      currency: inv.currency,
      status: inv.status,
      planName: subscription.plan.name,
      invoicePdf: inv.invoice_pdf,
      hostedInvoiceUrl: inv.hosted_invoice_url,
    }));

    res.json({ success: true, invoices });
  }
);
