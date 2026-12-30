import "dotenv/config";
import "./utils/jobs/email/worker.js"; // Start the SQS email worker
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { errorMiddleware } from "./middlewares/error.js";
import morgan from "morgan";
import prisma from "./db/client.js";
import { auth } from "./lib/auth.js";
import { toNodeHandler } from "better-auth/node";
import { handleWebhook } from "./functions/payment.js";

// routes
import userRoutes from "./routes/user.routes.js";
import teamRoutes from "./routes/team.routes.js";
import postRoutes from "./routes/post.routes.js";
import paymentRoutes from "./routes/payment.routes.js";

export const envMode = process.env.NODE_ENV;
const port: number = Number(process.env.PORT) || 3000;
const app = express();
app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: envMode !== "DEVELOPMENT",
    crossOriginEmbedderPolicy: envMode !== "DEVELOPMENT",
  })
);

// Stripe webhook MUST receive raw body BEFORE express.json() parses the payload
app.post(
  "/api/payment/webhook",
  express.raw({ type: "application/json" }),
  handleWebhook
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true); // allow server-side requests

      const configuredDomain = process.env.CLIENT_DOMAIN || "blog.com";
      const escapedDomain = configuredDomain.replace(/\./g, "\\.");
      const allowedPatterns = [
        new RegExp(`^https?:\\/\\/([a-z0-9-]+\\.)?${escapedDomain}(?::\\d+)?$`),
        /^https?:\/\/([a-z0-9-]+\.)?blogapp\.tech(?::\d+)?$/,
        /^https?:\/\/([a-z0-9-]+\.)?blog\.com(?::\d+)?$/,
        /^https?:\/\/([a-z0-9-]+\.)?sunilspace\.me(?::\d+)?$/,
        /^https?:\/\/([a-z0-9-]+\.)?localhost(?::\d+)?$/,
      ];

      if (allowedPatterns.some((pattern) => pattern.test(origin))) {
        callback(null, true);
      } else {
        callback(new Error("CORS not allowed for this origin: " + origin));
      }
    },

    credentials: true,
    methods: ["GET", "PUT", "PATCH", "POST", "DELETE"],
    optionsSuccessStatus: 204,
  })
);
app.use(morgan("dev"));

app.get("/", (_req, res) => {
  res.json({ message: "Hello, World!" });
});

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

// routes
app.all(/^\/api\/auth(?:\/.*)?$/, toNodeHandler(auth));
app.use("/api/user", userRoutes);
app.use("/api/team", teamRoutes);
app.use("/api/post", postRoutes);
app.use("/api/payment", paymentRoutes);

// 404
app.get(/.*/, (_req, res) => {
  res.status(404).json({
    success: false,
    message: "Page not found",
  });
});

async function startServer() {
  try {
    await prisma.$connect();
    console.log("\x1b[33mDatabase connected successfully!\x1b[0m");

    app.listen(port, "0.0.0.0", () => {
      console.log(
        `\x1b[33mServer is working on Port: ${port} in ${envMode} Mode.\x1b[0m`
      );
    });
  } catch (error) {
    console.error("\x1b[31mDatabase connection failed!\x1b[0m", error);
    process.exit(1);
  }
}
startServer();
app.use(errorMiddleware);
