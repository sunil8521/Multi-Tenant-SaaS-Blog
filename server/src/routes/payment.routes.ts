import { Router } from "express";
import express from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import {
  getPlans,
  getSubscription,
  createCheckoutSession,
  handleWebhook,
  cancelSubscription,
} from "../functions/payment.js";

const paymentRoutes: Router = Router();

// Stripe webhook needs raw body, NOT json-parsed
paymentRoutes.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  handleWebhook
);

// Regular routes (use JSON body)
paymentRoutes.get("/plans", getPlans);
paymentRoutes.get("/subscription", authMiddleware, getSubscription);
paymentRoutes.post("/create-checkout", authMiddleware, createCheckoutSession);
paymentRoutes.post("/cancel", authMiddleware, cancelSubscription);

export default paymentRoutes;
