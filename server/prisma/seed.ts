import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function seed() {
  console.log("🌱 Seeding plans...");

  await prisma.plan.upsert({
    where: { type: "FREE" },
    update: {},
    create: {
      name: "Free",
      type: "FREE",
      priceMonthly: 0,
      stripePriceId: null,
      maxMembers: 3,
      maxPosts: 10,
      storageLimitMb: 50,
      features: ["basic_blog", "comments"],
    },
  });

  await prisma.plan.upsert({
    where: { type: "PRO" },
    update: {},
    create: {
      name: "Pro",
      type: "PRO",
      priceMonthly: 999, // $9.99
      stripePriceId: null, // Replace with real Stripe Price ID after creating in dashboard
      maxMembers: 10,
      maxPosts: 100,
      storageLimitMb: 500,
      features: ["basic_blog", "comments", "custom_domain", "analytics", "priority_support"],
    },
  });

  await prisma.plan.upsert({
    where: { type: "ENTERPRISE" },
    update: {},
    create: {
      name: "Enterprise",
      type: "ENTERPRISE",
      priceMonthly: 2999, // $29.99
      stripePriceId: null, // Replace with real Stripe Price ID
      maxMembers: 50,
      maxPosts: -1, // unlimited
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
  });

  console.log("✅ Plans seeded successfully!");
}

seed()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
