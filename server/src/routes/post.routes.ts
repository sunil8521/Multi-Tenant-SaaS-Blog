import { Router } from "express";
import {
  authMiddleware,
  optionalAuthMiddleware,
} from "../middlewares/authMiddleware.js";
import { enforcePostLimit } from "../middlewares/planLimits.js";
import {
  CreatePost,
  DeleteMyPost,
  GetMyPost,
  GetMyDrafts,
  GetMyEditablePost,
  PublishDraft,
  GetAllPost,
  GetPost,
  PresignedUrl,
  UpdateMyPost,
  GetAllTags,
  GetPostComments,
  CreatePostComment,
  CreatePostReply,
  GetReplyComments,
  DeleteComment,
  toggleBookmark,
  toggleLike,
  GetBookmarks,
  GetPostViewAnalytics,
  GetTeamViewAnalytics,
} from "../functions/post.js";

const postRoutes: Router = Router();

postRoutes.post("/create", authMiddleware, enforcePostLimit, CreatePost);
postRoutes.put("/update/:slug", authMiddleware, UpdateMyPost);
postRoutes.delete("/delete/:slug", authMiddleware, DeleteMyPost);
postRoutes.get("/get-my", authMiddleware, GetMyPost);
postRoutes.get("/drafts", authMiddleware, GetMyDrafts);
postRoutes.get("/my/:slug", authMiddleware, GetMyEditablePost);
postRoutes.post("/publish-draft/:slug", authMiddleware, PublishDraft);
postRoutes.get("/bookmarks", authMiddleware, GetBookmarks);

postRoutes.get("/getall/:subDomain", optionalAuthMiddleware, GetAllPost);
postRoutes.get("/get/:subDomain/:slug", optionalAuthMiddleware, GetPost);
postRoutes.get("/get-tags/:subDomain", GetAllTags);

postRoutes.get("/get-comments/:postId", GetPostComments);
postRoutes.get("/get-replies/:postId/:commentId", GetReplyComments);

postRoutes.post("/add-comments/:postId", CreatePostComment);
postRoutes.post("/add-replies/:postId/:commentId", CreatePostReply);
postRoutes.delete("/comment/:commentId", authMiddleware, DeleteComment);

// AWS S3 presigned upload
postRoutes.post("/presign", authMiddleware, PresignedUrl);

// Bookmarks & Likes
postRoutes.post("/bookmark-post", authMiddleware, toggleBookmark);
postRoutes.post("/like-post", authMiddleware, toggleLike);

// AWS DynamoDB analytics routes
postRoutes.get("/analytics/post/:postId", authMiddleware, GetPostViewAnalytics);
postRoutes.get("/analytics/team/:subDomain", authMiddleware, GetTeamViewAnalytics);

export default postRoutes;
