import { Router } from "express";
import {
  CreateTeam,
  CheckSubdomin,
  GetDashboardStats,
  GetAllTeamUsers,
  GetTeamInvites,
  CancelTeamInvite,
  RemoveTeamUser,
  GetTeamSettings,
  UpdateTeamSettings,
  ChangeTeamMemberRole,
} from "../functions/team.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { checkAdmin } from "../middlewares/checkAdmin.js";

const teamRoutes: Router = Router();

teamRoutes.post("/create-team", CreateTeam);
teamRoutes.get("/validate", CheckSubdomin);

// Team / Admin APIs
teamRoutes.get("/stats", authMiddleware, GetDashboardStats);
teamRoutes.get("/users", authMiddleware, GetAllTeamUsers);
teamRoutes.get("/invites", authMiddleware, checkAdmin("ADMIN"), GetTeamInvites);
teamRoutes.delete("/invites/:inviteId", authMiddleware, checkAdmin("ADMIN"), CancelTeamInvite);
teamRoutes.delete("/users/:userId", authMiddleware, checkAdmin("ADMIN"), RemoveTeamUser);
teamRoutes.put("/users/:userId/role", authMiddleware, checkAdmin("ADMIN"), ChangeTeamMemberRole);
teamRoutes.get("/settings", authMiddleware, checkAdmin("ADMIN"), GetTeamSettings);
teamRoutes.put("/settings", authMiddleware, checkAdmin("ADMIN"), UpdateTeamSettings);

export default teamRoutes;
