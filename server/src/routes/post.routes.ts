import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { enforcePostLimit } from "../middlewares/planLimits.js";
import { upload } from "../middlewares/multer.js";
import {CreatePost,DeleteMyPost,GetMyPost,GetAllPost,GetPost, GenerateUploadSignature, UpdateMyPost,GetAllTags, GetPostComments,CreatePostComment,CreatePostReply,GetReplyComments,toggleBookmark,toggleLike, GetMyDrafts, PublishDraft, GetBookmarks, DeleteComment} from "../functions/post.js";

const postRoutes: Router = Router();

postRoutes.post("/create", authMiddleware, enforcePostLimit, CreatePost);
postRoutes.put("/update/:slug", authMiddleware, UpdateMyPost);
postRoutes.delete("/delete/:slug", authMiddleware, DeleteMyPost);
postRoutes.get("/get-my", authMiddleware, GetMyPost);
postRoutes.get("/drafts", authMiddleware, GetMyDrafts);
postRoutes.post("/publish-draft/:slug", authMiddleware, PublishDraft);
postRoutes.get("/bookmarks", authMiddleware, GetBookmarks);

postRoutes.get("/getall/:subDomain", GetAllPost);
postRoutes.get("/get/:subDomain/:slug", GetPost);
postRoutes.get("/get-tags/:subDomain", GetAllTags);
    
postRoutes.get("/get-comments/:postId", GetPostComments);
postRoutes.get("/get-replies/:postId/:commentId", GetReplyComments);

postRoutes.post("/add-comments/:postId", CreatePostComment);
postRoutes.post("/add-replies/:postId/:commentId", CreatePostReply);

postRoutes.get("/upload-signature", authMiddleware, GenerateUploadSignature);
postRoutes.post("/bookmark-post", authMiddleware, toggleBookmark);
postRoutes.post("/like-post", authMiddleware, toggleLike);
postRoutes.delete("/comment/:commentId", authMiddleware, DeleteComment);

export default postRoutes;