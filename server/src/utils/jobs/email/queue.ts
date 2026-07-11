import { Queue } from "bullmq";
import { createRedisConnection } from "../../redis.js";

export interface EmailJob {
  to: string;
  subject: string;
  html: string;
}

const emailQueue = new Queue("email-queue", {
  connection: createRedisConnection(),
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: { count: 100 }, // keep last 100 completed jobs
    removeOnFail: { count: 50 },
  },
});

export const sendEmailJob = async (data: EmailJob) => {
  try {
    const job = await emailQueue.add("send-email", {
      to: data.to,
      subject: data.subject,
      html: data.html,
      timestamp: new Date().toISOString(),
    });
    console.log(`📨 Queued email to ${data.to} (Job ID: ${job.id})`);
    return job;
  } catch (error) {
    console.error("❌ Failed to queue email:", error);
    throw error;
  }
};
