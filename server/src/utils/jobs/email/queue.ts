import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";

const queueUrl = process.env.SQS_QUEUE_URL;
const awsRegion = process.env.AWS_REGION;
const awsAccessKey = process.env.AWS_ACCESS_KEY;
const awsSecretKey = process.env.AWS_SECRET_ACCESS_KEY;

const sqs =
  awsRegion && awsAccessKey && awsSecretKey
    ? new SQSClient({
        region: awsRegion,
        credentials: {
          accessKeyId: awsAccessKey,
          secretAccessKey: awsSecretKey,
        },
      })
    : null;

export interface EmailJob {
  to: string;
  subject: string;
  html: string;
}

export const sendEmailJob = async (data: EmailJob) => {
  if (!sqs || !queueUrl) {
    console.warn("⚠️ Skipping email enqueue: SQS is not configured");
    return null;
  }

  try {
    const messageBody = JSON.stringify({
      to: data.to,
      subject: data.subject,
      html: data.html,
      timestamp: new Date().toISOString(),
    });

    const command = new SendMessageCommand({
      QueueUrl: queueUrl,
      MessageBody: messageBody,
      MessageAttributes: {
        MessageType: { DataType: "String", StringValue: "email" },
        Priority: { DataType: "String", StringValue: "normal" },
      },
    });

    const result = await sqs.send(command);
    console.log(`📨 Queued email to ${data.to} (Message ID: ${result.MessageId})`);
    return result;
  } catch (error) {
    console.error("❌ Failed to queue email:", error);
    throw error;
  }
};
