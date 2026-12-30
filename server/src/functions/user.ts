import type { NextFunction, Request, Response } from "express";
import { TryCatch } from "../middlewares/error.js";
import ErrorHandler from "../utils/errorHandler.js";
import prisma from "../db/client.js";
import { generateInviteCode } from "../utils/inviteCodeGeneratae.js";
import { sendEmailJob } from "../utils/jobs/email/queue.js";
import {
  userInviteTemplate,
  teamMemberWelcomeTemplate,
} from "../utils/constants.js";
import { auth } from "../lib/auth.js";

const ctx = await auth.$context;

function buildTeamBaseUrl(subdomain: string): string {
  const protocol = process.env.CLIENT_PROTOCOL || "http";
  const baseDomain = process.env.CLIENT_DOMAIN || "blog.com";
  const host =
    process.env.NODE_ENV === "PRODUCTION" ? baseDomain : `${baseDomain}:5173`;
  return `${protocol}://${subdomain}.${host}`;
}

export const getUserProfile = TryCatch(
  async (req: Request, res: Response, _next: NextFunction) => {
    res
      .status(200)
      .json({ success: true, data: { ...req.user, role: req.role } });
  }
);

export const inviteUserToTeam = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const { email, role } = req.body;
    const HOUR_48 = 48 * 60 * 60 * 1000;

    if (!email || !role) {
      return next(new ErrorHandler(400, "Please provide all required fields"));
    }
    const now = new Date();

    const existingInvite = await prisma.invite.findFirst({
      where: { email, teamId: req.teamId! },
    });
    if (existingInvite) {
      const totalTime =
        now.getTime() - new Date(existingInvite.createdAt).getTime();
      if (totalTime < HOUR_48) {
        return next(
          new ErrorHandler(
            400,
            "User is already invited within last 48 hours, try later"
          )
        );
      }
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      const isMember = await prisma.teamMember.findFirst({
        where: {
          teamId: req.teamId!,
          userId: existingUser.id,
        },
      });
      if (isMember) {
        return next(
          new ErrorHandler(400, "User is already a member of the team")
        );
      }
    }

    const code = generateInviteCode();

    await prisma.invite.create({
      data: {
        email,
        token: code,
        invitedById: req.user!.id,
        teamId: req.teamId!,
        role,
      },
    });

    const inviteLink = `${buildTeamBaseUrl(req.subdomain!)}/join?c=${code}`;
    await sendEmailJob({
      to: email,
      subject: "You're invited to join a team!",
      html: userInviteTemplate(req.teamName!, req.subdomain!, inviteLink),
    });

    res
      .status(201)
      .json({ success: true, message: "User invited successfully" });
  }
);

export const verifyInviteToken = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const { token } = req.body as { token?: string };

    if (!token) {
      return next(new ErrorHandler(400, "Invite token is required"));
    }

    const invite = await prisma.invite.findUnique({
      where: { token },
    });

    if (!invite) {
      return next(new ErrorHandler(404, "Invalid or expired invite token"));
    }

    const HOUR_48 = 48 * 60 * 60 * 1000;
    const createdAt = new Date(invite.createdAt).getTime();
    if (Date.now() - createdAt > HOUR_48) {
      return next(new ErrorHandler(400, "Invite token has expired"));
    }

    const user = await prisma.user.findUnique({
      where: { email: invite.email },
    });

    if (user) {
      const member = await prisma.teamMember.findUnique({
        where: {
          teamId_userId: {
            teamId: invite.teamId,
            userId: user.id,
          },
        },
      });

      if (member) {
        return next(
          new ErrorHandler(400, "User is already a member of this team")
        );
      }

      return res.status(200).json({
        success: true,
        signup: false,
        message: "Valid token, proceed to join team",
        data: {
          id: invite.id,
          email: invite.email,
          teamId: invite.teamId,
          role: invite.role,
        },
      });
    }

    return res.status(200).json({
      success: true,
      signup: true,
      message: "Valid token, proceed to signup",
      data: {
        id: invite.id,
        email: invite.email,
        teamId: invite.teamId,
        role: invite.role,
      },
    });
  }
);

export const JoinTeam = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const { email, teamId, role, inviteId } = req.body;
    if (!email || !teamId || !role) {
      return next(
        new ErrorHandler(400, "Email, teamId, and role are required")
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (!user) {
      return next(new ErrorHandler(404, "User not found"));
    }

    await prisma.teamMember.create({
      data: {
        userId: user.id,
        teamId,
        role,
      },
    });

    if (inviteId) {
      await prisma.invite.delete({
        where: { id: inviteId },
      });
    }

    return res.status(200).json({
      success: true,
      message: "User successfully joined the team",
    });
  }
);

export const SignupAndJoinTeam = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const { email, fullName, jobTitle, password, role, teamId, inviteId } =
      req.body;
    if (!email || !fullName || !password || !teamId || !role) {
      return next(new ErrorHandler(400, "Please provide all required fields"));
    }
    const team = await prisma.team.findUnique({ where: { id: teamId } });
    if (!team) {
      return next(new ErrorHandler(404, "Team does not exist"));
    }
    const hashedPass = await ctx.password.hash(password);

    await prisma.$transaction(async (tx) => {
      const userData = await tx.user.create({
        data: {
          fullName,
          email,
          jobTitle,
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

      await tx.teamMember.create({
        data: {
          teamId,
          userId: userData.id,
          role,
        },
      });

      return { userData };
    });

    if (inviteId) {
      await prisma.invite.delete({
        where: { id: inviteId },
      });
    }

    sendEmailJob({
      to: email,
      subject: "Welcome to TeamBlog!",
      html: teamMemberWelcomeTemplate(
        fullName,
        team.name,
        buildTeamBaseUrl(team.subdomain)
      ),
    }).catch((err) => console.error("Email job enqueue failed", err));

    res.status(201).json({
      success: true,
      message: "Sign-up successfully. please login to continue.",
    });
  }
);
