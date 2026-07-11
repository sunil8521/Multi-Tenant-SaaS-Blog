"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
var client_1 = require("@prisma/client");
var prisma = new client_1.PrismaClient();
function seed() {
    return __awaiter(this, void 0, void 0, function () {
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    console.log("🌱 Seeding plans...");
                    return [4 /*yield*/, prisma.plan.upsert({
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
                        })];
                case 1:
                    _a.sent();
                    return [4 /*yield*/, prisma.plan.upsert({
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
                        })];
                case 2:
                    _a.sent();
                    return [4 /*yield*/, prisma.plan.upsert({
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
                        })];
                case 3:
                    _a.sent();
                    console.log("✅ Plans seeded successfully!");
                    return [2 /*return*/];
            }
        });
    });
}
seed()
    .catch(function (e) {
    console.error("❌ Seed failed:", e);
    process.exit(1);
})
    .finally(function () { return prisma.$disconnect(); });
