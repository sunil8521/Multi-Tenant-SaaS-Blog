import prisma from "../db/client.js";
import type { Request, Response, NextFunction } from "express";
import { TryCatch } from "../middlewares/error.js";
import ErrorHandler from "../utils/errorHandler.js";
import { auth } from "../lib/auth.js";
import { sendEmailJob } from "../utils/jobs/email/queue.js";
import { welcomeEmailTemplate } from "../utils/constants.js";
import { getTeamAnalytics } from "../utils/dynamodb.js";
import type { Role } from "@prisma/client";

function buildTeamUrl(subdomain: string): string {
  const protocol = process.env.CLIENT_PROTOCOL || "http";
  const baseDomain = process.env.CLIENT_DOMAIN || "blog.com";
  const host =
    process.env.NODE_ENV === "PRODUCTION"
      ? baseDomain
      : `${baseDomain}:5173`;
  return `${protocol}://${subdomain}.${host}`;
}

export const CreateTeam = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const {
      fullName,
      email,
      confirmPassword,
      jobTittle,
      teamName,
      subdomain,
      industry,
    } = req.body;

    const ctx = await auth.$context;

    if (!fullName || !email || !confirmPassword || !teamName || !subdomain) {
      return next(new ErrorHandler(400, "Missing required fields"));
    }

    const hashedPass = await ctx.password.hash(confirmPassword);

    const result = await prisma.$transaction(async (tx) => {
      const userData = await tx.user.create({
        data: {
          fullName,
          email,
          jobTitle: jobTittle,
        },
      });

      await tx.account.create({
        data: {
          userId: userData.id,
          accountId: userData.id,
          providerId: "credential",
          password: hashedPass,
        },
      });

      const teamData = await tx.team.create({
        data: {
          name: teamName,
          subdomain: subdomain.toLowerCase(),
          category: industry,
          ownerId: userData.id,
        },
      });

      await tx.teamMember.create({
        data: {
          teamId: teamData.id,
          userId: userData.id,
          role: "ADMIN",
        },
      });

      return { teamData, userData };
    });

    sendEmailJob({
      to: email,
      subject: "Welcome to TeamBlog!",
      html: welcomeEmailTemplate(
        teamName,
        subdomain,
        buildTeamUrl(subdomain.toLowerCase()),
        email,
        fullName
      ),
    }).catch((err) => console.error("Email job enqueue failed", err));

    res.status(201).json({
      success: true,
      message: `Team "${result.teamData.name}" created successfully.`,
      subdomain,
    });
  }
);

export const CheckSubdomin = TryCatch(
  async (req: Request, res: Response, _next: NextFunction) => {
    const raw = req.query.subdomain;
    const subdomain = Array.isArray(raw) ? raw[0] : raw;
    if (!subdomain || typeof subdomain !== "string") {
      return res.status(400).json({ exists: false });
    }
    const team = await prisma.team.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      select: { id: true },
    });
    res.json({ exists: !!team });
  }
);

export const GetDashboardStats = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const teamId = req.teamId;
    if (!teamId) return next(new ErrorHandler(400, "Team ID required"));

    const [totalUsers, totalPosts, totalDrafts, teamAnalytics, recentPosts] =
      await Promise.all([
        prisma.teamMember.count({ where: { teamId } }),
        prisma.post.count({ where: { teamId, published: true } }),
        prisma.post.count({ where: { teamId, published: false } }),
        getTeamAnalytics(teamId),
        prisma.post.findMany({
          where: { teamId },
          take: 5,
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            title: true,
            slug: true,
            published: true,
            readTime: true,
            updatedAt: true,
            author: {
              select: { id: true, fullName: true, image: true },
            },
            _count: {
              select: { likes: true, comments: true },
            },
          },
        }),
      ]);

    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalPosts,
        totalDrafts,
        totalViews: teamAnalytics.totalTeamViews,
      },
      recentPosts,
    });
  }
);

export const GetAllTeamUsers = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const teamId = req.teamId;
    if (!teamId) return next(new ErrorHandler(400, "Team ID required"));

    const members = await prisma.teamMember.findMany({
      where: { teamId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            image: true,
            jobTitle: true,
            createdAt: true,
            _count: {
              select: {
                posts: {
                  where: { teamId },
                },
              },
            },
          },
        },
      },
    });

    res.status(200).json({
      success: true,
      users: members.map((m) => ({
        id: m.user.id,
        fullName: m.user.fullName,
        email: m.user.email,
        image: m.user.image,
        jobTitle: m.user.jobTitle,
        createdAt: m.user.createdAt,
        postsCount: m.user._count.posts,
        role: m.role,
      })),
    });
  }
);

export const GetTeamInvites = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const teamId = req.teamId;
    if (!teamId) return next(new ErrorHandler(400, "Team ID required"));

    const invites = await prisma.invite.findMany({
      where: { teamId, acceptedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        invitedBy: {
          select: { fullName: true },
        },
      },
    });

    res.status(200).json({
      success: true,
      invites,
    });
  }
);

export const CancelTeamInvite = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const teamId = req.teamId;
    const inviteId = req.params.inviteId as string;
    if (!teamId || !inviteId) {
      return next(new ErrorHandler(400, "Missing parameters"));
    }

    const invite = await prisma.invite.findFirst({
      where: { id: inviteId, teamId },
    });
    if (!invite) {
      return next(new ErrorHandler(404, "Invitation not found"));
    }

    await prisma.invite.delete({ where: { id: inviteId } });

    res.status(200).json({ success: true, message: "Invitation cancelled" });
  }
);

export const RemoveTeamUser = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.params.userId as string;
    const teamId = req.teamId;

    if (!teamId || !userId) {
      return next(new ErrorHandler(400, "Missing parameters"));
    }

    const team = await prisma.team.findUnique({ where: { id: teamId } });
    if (team?.ownerId === userId) {
      return next(new ErrorHandler(403, "Cannot remove team owner"));
    }

    await prisma.teamMember.delete({
      where: { teamId_userId: { teamId, userId } },
    });

    res.status(200).json({ success: true, message: "User removed from team" });
  }
);

export const GetTeamSettings = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const teamId = req.teamId;
    if (!teamId) return next(new ErrorHandler(400, "Team ID required"));

    const team = await prisma.team.findUnique({
      where: { id: teamId },
      select: {
        id: true,
        name: true,
        subdomain: true,
        description: true,
        category: true,
        ownerId: true,
        createdAt: true,
      },
    });

    if (!team) return next(new ErrorHandler(404, "Team not found"));

    res.status(200).json({ success: true, team });
  }
);

export const UpdateTeamSettings = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const teamId = req.teamId;
    const { name, category, description } = req.body as {
      name?: string;
      category?: string;
      description?: string;
    };

    if (!teamId) return next(new ErrorHandler(400, "Team ID required"));

    const updateData: {
      name?: string;
      category?: string;
      description?: string;
    } = {};
    if (name !== undefined) updateData.name = name;
    if (category !== undefined) updateData.category = category;
    if (description !== undefined) updateData.description = description;

    const updatedTeam = await prisma.team.update({
      where: { id: teamId },
      data: updateData,
    });

    res.status(200).json({
      success: true,
      message: "Settings updated",
      team: updatedTeam,
    });
  }
);

export const ChangeTeamMemberRole = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.params.userId as string;
    const { role } = req.body as { role?: string };
    const teamId = req.teamId;

    if (!teamId || !userId || !role) {
      return next(new ErrorHandler(400, "Missing parameters"));
    }

    const normalizedRole = role.toUpperCase();
    if (normalizedRole !== "ADMIN" && normalizedRole !== "MEMBER") {
      return next(new ErrorHandler(400, "Role must be ADMIN or MEMBER"));
    }

    const team = await prisma.team.findUnique({ where: { id: teamId } });
    if (team?.ownerId === userId) {
      return next(new ErrorHandler(403, "Cannot change team owner's role"));
    }

    await prisma.teamMember.update({
      where: { teamId_userId: { teamId, userId } },
      data: { role: normalizedRole as Role },
    });

    res.status(200).json({
      success: true,
      message: "User role updated successfully",
    });
  }
);
