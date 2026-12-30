import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { checkAdmin } from "../middlewares/checkAdmin.js";
import {
  getPlans,
  getSubscription,
  createCheckoutSession,
  confirmCheckoutSession,
  cancelSubscription,
  getInvoices,
} from "../functions/payment.js";

const paymentRoutes: Router = Router();

paymentRoutes.get("/plans", getPlans);
paymentRoutes.get("/subscription", authMiddleware, getSubscription);
paymentRoutes.get("/invoices", authMiddleware, checkAdmin("ADMIN"), getInvoices);
paymentRoutes.post("/create-checkout", authMiddleware, checkAdmin("ADMIN"), createCheckoutSession);
paymentRoutes.post("/confirm-checkout", authMiddleware, checkAdmin("ADMIN"), confirmCheckoutSession);
paymentRoutes.post("/cancel", authMiddleware, checkAdmin("ADMIN"), cancelSubscription);

export default paymentRoutes;
