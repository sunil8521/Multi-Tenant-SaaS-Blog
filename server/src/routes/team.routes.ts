import { Router } from "express";
import {CreateTeam, CheckSubdomin, GetDashboardStats, GetAllTeamUsers, RemoveTeamUser, UpdateTeamSettings, ChangeTeamMemberRole} from "../functions/team.js"
import { authMiddleware } from "../middlewares/authMiddleware.js";
const teamRoutes: Router = Router();

teamRoutes.post("/create-team",CreateTeam)
teamRoutes.get("/validate",CheckSubdomin)

// Admin APIs
teamRoutes.get("/stats", authMiddleware, GetDashboardStats);
teamRoutes.get("/users", authMiddleware, GetAllTeamUsers);
teamRoutes.delete("/users/:userId", authMiddleware, RemoveTeamUser);
teamRoutes.put("/users/:userId/role", authMiddleware, ChangeTeamMemberRole);
teamRoutes.put("/settings", authMiddleware, UpdateTeamSettings);

export default teamRoutes;
