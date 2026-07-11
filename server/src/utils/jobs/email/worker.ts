import { Worker } from "bullmq";
import nodemailer from "nodemailer";
import { createRedisConnection } from "../../redis.js";

// Email transporter (Gmail)
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER!,
    pass: process.env.EMAIL_PASSWORD!,
  },
});

transporter.verify((error) => {
  if (error) console.log("❌ Email configuration error:", error);
  else console.log("✅ Email server is ready to send messages");
});

// BullMQ Worker
const emailWorker = new Worker(
  "email-queue",
  async (job) => {
    const { to, subject, html } = job.data;
    console.log(`📨 Processing email job for: ${to} (Job ${job.id})`);

    await transporter.sendMail({
      from: `"SaaS Blog" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });

    console.log(`✅ Email sent to ${to}`);
  },
  {
    connection: createRedisConnection(),
    concurrency: 3, // process up to 3 emails at a time
  }
);

emailWorker.on("failed", (job, err) => {
  console.error(`💥 Email job ${job?.id} failed:`, err.message);
});

emailWorker.on("completed", (job) => {
  console.log(`✅ Email job ${job.id} completed`);
});

console.log("🚀 BullMQ Email Worker started...");
