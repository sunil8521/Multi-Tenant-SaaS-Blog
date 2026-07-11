import { Redis } from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

// Shared connection for general use (caching, etc.)
let redisInstance: Redis | null = null;

export const getRedis = (): Redis => {
  if (!redisInstance) {
    redisInstance = new Redis(REDIS_URL, {
      maxRetriesPerRequest: null, // Required by BullMQ
    });

    redisInstance.on("connect", () => {
      console.log("✅ Redis connected successfully");
    });

    redisInstance.on("error", (err: Error) => {
      console.error(`❌ Redis connection error: ${err.message}`);
    });
  }
  return redisInstance;
};

// Factory for BullMQ (it needs fresh connections)
export const createRedisConnection = () => {
  return new Redis(REDIS_URL, {
    maxRetriesPerRequest: null,
  });
};
