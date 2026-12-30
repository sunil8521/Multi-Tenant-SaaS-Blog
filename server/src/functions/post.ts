import prisma from "../db/client.js";
import type { Request, Response, NextFunction } from "express";
import { TryCatch } from "../middlewares/error.js";
import ErrorHandler from "../utils/errorHandler.js";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import slugify from "slugify";
import { nanoid } from "nanoid";
import {
  trackPostView,
  getPostViewCount,
  getPostAnalytics,
  getTeamAnalytics,
} from "../utils/dynamodb.js";

const s3Client = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const CreatePresignedUrl = async (key: string): Promise<string> => {
  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME!,
    Key: key,
    ContentType: "image/*",
  });
  return getSignedUrl(s3Client, command, { expiresIn: 3600 });
};

export const calculateReadTime = (content: string): string => {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const wordsPerMinute = 200;
  const minutes = Math.max(1, Math.ceil(words / wordsPerMinute));
  return `${minutes} min read`;
};

// ──────────────── Create Post (Published or Draft) ────────────────
export const CreatePost = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const { title, excerpt, content, tags = [], coverImage, isDraft } = req.body as {
      title?: string;
      excerpt?: string;
      content?: string;
      tags?: string[];
      coverImage?: string | null;
      isDraft?: boolean;
    };

    if (!title?.trim() || !content?.trim()) {
      return next(new ErrorHandler(400, "Title and content are required"));
    }

    const slug = slugify.default(title, { lower: true, strict: true }) || "post";
    const uniqueId = nanoid(6);
    const uniqueSlug = `${slug}-${uniqueId}`;

    const newPost = await prisma.$transaction(async (tx) => {
      const created = await tx.post.create({
        data: {
          title: title.trim(),
          excerpt: excerpt?.trim() || null,
          content: content.trim(),
          slug: uniqueSlug,
          authorId: req.user!.id,
          teamId: req.teamId!,
          readTime: calculateReadTime(content),
          publishedAt: isDraft ? null : new Date(),
          published: !isDraft,
          image: coverImage || null,
        },
      });

      for (const tagName of tags) {
        const cleanTag = tagName.trim();
        if (!cleanTag) continue;
        const tag = await tx.tag.upsert({
          where: {
            name_teamId: { name: cleanTag, teamId: req.teamId! },
          },
          update: {
            usageCount: { increment: 1 },
          },
          create: {
            name: cleanTag,
            teamId: req.teamId!,
            usageCount: 1,
          },
        });

        await tx.postOnTag.create({
          data: {
            postId: created.id,
            tagId: tag.id,
          },
        });
      }

      return created;
    });

    res.status(201).json({
      success: true,
      message: isDraft ? "Draft saved successfully" : "Post created successfully",
      post: newPost,
    });
  }
);

// ──────────────── Public Feed (with optional user liked/bookmarked status) ────────────────
export const GetAllPost = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const subDomain = req.params.subDomain as string;
    const userId = req.user?.id;
    const {
      page = 1,
      limit = 10,
      search = "",
      tag,
    } = req.query as {
      page?: string;
      limit?: string;
      search?: string;
      tag?: string;
    };
    const skip = (Number(page) - 1) * Number(limit);

    const team = await prisma.team.findUnique({
      where: { subdomain: subDomain },
      select: { id: true },
    });

    if (!team) return next(new ErrorHandler(404, "Team not found"));
    const filters: any = {
      published: true,
      teamId: team.id,
    };

    if (search) {
      filters.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { excerpt: { contains: search, mode: "insensitive" } },
      ];
    }

    if (tag) {
      filters.tags = {
        some: {
          tag: {
            name: { equals: tag, mode: "insensitive" },
          },
        },
      };
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where: filters,
        orderBy: { publishedAt: "desc" },
        skip,
        take: Number(limit),
        select: {
          id: true,
          title: true,
          slug: true,
          excerpt: true,
          image: true,
          readTime: true,
          publishedAt: true,
          featured: true,
          content: true,
          author: {
            select: {
              id: true,
              fullName: true,
              image: true,
              email: true,
            },
          },
          _count: {
            select: {
              comments: true,
              likes: true,
            },
          },
          tags: {
            select: {
              tag: { select: { name: true } },
            },
          },
          likes: userId ? { where: { userId }, select: { id: true } } : false,
          bookmarks: userId
            ? { where: { userId }, select: { id: true } }
            : false,
        },
      }),
      prisma.post.count({ where: filters }),
    ]);

    res.json({
      success: true,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
      posts: posts.map((post) => {
        const isLiked = Array.isArray(post.likes) && post.likes.length > 0;
        const isBookmarked =
          Array.isArray(post.bookmarks) && post.bookmarks.length > 0;
        return {
          id: post.id,
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          image: post.image,
          readTime: post.readTime,
          publishedAt: post.publishedAt,
          featured: post.featured,
          content: post.content,
          author: post.author,
          isLiked,
          isBookmarked,
          commentCount: post._count.comments,
          likeCount: post._count.likes,
          tags: post.tags.map((t) => t.tag.name),
        };
      }),
    });
  }
);

export const GetAllTags = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const subDomain = req.params.subDomain as string;
    const team = await prisma.team.findUnique({
      where: { subdomain: subDomain },
      select: { id: true },
    });
    if (!team) return next(new ErrorHandler(404, "Team not found"));

    const tags = await prisma.tag.findMany({
      where: { teamId: team.id },
      orderBy: { usageCount: "desc" },
      select: {
        name: true,
        usageCount: true,
      },
    });
    const trendingTags = [...tags]
      .sort((a, b) => b.usageCount - a.usageCount)
      .slice(0, 7);

    res.json({
      success: true,
      tags,
      trendingTags,
    });
  }
);

// ──────────────── Single Post View + DynamoDB View Tracking ────────────────
export const GetPost = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const subDomain = req.params.subDomain as string;
    const slug = req.params.slug as string;
    const userId = req.user?.id;
    const team = await prisma.team.findUnique({
      where: { subdomain: subDomain },
      select: { id: true },
    });
    if (!team) return next(new ErrorHandler(404, "Team not found"));

    const post = await prisma.post.findFirst({
      where: { slug, teamId: team.id, published: true },
      select: {
        id: true,
        title: true,
        slug: true,
        image: true,
        readTime: true,
        publishedAt: true,
        featured: true,
        content: true,
        author: {
          select: {
            fullName: true,
            image: true,
            email: true,
          },
        },
        _count: {
          select: {
            comments: true,
            likes: true,
          },
        },
        tags: {
          select: {
            tag: { select: { name: true } },
          },
        },
        likes: userId ? { where: { userId }, select: { id: true } } : false,
        bookmarks: userId
          ? { where: { userId }, select: { id: true } }
          : false,
      },
    });
    if (!post) return next(new ErrorHandler(404, "Post not found"));

    // Track post view in DynamoDB (fire-and-forget)
    trackPostView({
      postId: post.id,
      teamId: team.id,
      viewerIp:
        req.ip || (req.headers["x-forwarded-for"] as string) || undefined,
      userAgent: req.headers["user-agent"] || undefined,
    }).catch(() => {});

    const viewCount = await getPostViewCount(post.id);

    const response = {
      ...post,
      isLiked: Array.isArray(post.likes) && post.likes.length > 0,
      isBookmarked: Array.isArray(post.bookmarks) && post.bookmarks.length > 0,
      viewCount,
      commentCount: post._count.comments,
      likeCount: post._count.likes,
      tags: post.tags.map((t: { tag: { name: string } }) => t.tag.name),
    };

    delete (response as any).likes;
    delete (response as any).bookmarks;

    res.json(response);
  }
);

// ──────────────── Comments ────────────────
export const GetPostComments = TryCatch(
  async (req: Request, res: Response, _next: NextFunction) => {
    const postId = req.params.postId as string;
    const { page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where: { postId, parentId: null },
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          content: true,
          createdAt: true,
          author: { select: { id: true, fullName: true, image: true } },
          _count: { select: { replies: true } },
        },
      }),
      prisma.comment.count({
        where: { postId, parentId: null },
      }),
    ]);

    res.json({
      comments,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        hasMore: skip + comments.length < total,
      },
    });
  }
);

export const GetReplyComments = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const postId = req.params.postId as string;
    const commentId = req.params.commentId as string;

    if (!postId || !commentId) {
      return next(
        new ErrorHandler(400, "Post ID and Comment ID are required.")
      );
    }

    const parentComment = await prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!parentComment) {
      return res.status(404).json({
        success: false,
        message: "Parent comment not found.",
      });
    }

    const replies = await prisma.comment.findMany({
      where: {
        postId,
        parentId: commentId,
      },
      select: {
        id: true,
        content: true,
        createdAt: true,
        author: {
          select: {
            id: true,
            fullName: true,
            image: true,
          },
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return res.status(200).json({
      success: true,
      count: replies.length,
      replies,
    });
  }
);

export const CreatePostComment = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const postId = req.params.postId as string;
    const { content, authorId } = req.body;

    if (!content?.trim()) {
      return next(new ErrorHandler(400, "Comment content is required."));
    }
    if (!postId || !authorId) {
      return next(
        new ErrorHandler(
          400,
          "Unable to add comment — missing post or user information."
        )
      );
    }

    await prisma.comment.create({
      data: {
        content: content.trim(),
        postId,
        authorId,
      },
    });

    res.status(201).json({
      success: true,
      message: "Comment added successfully.",
    });
  }
);

export const CreatePostReply = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const postId = req.params.postId as string;
    const commentId = req.params.commentId as string;
    const { content, authorId } = req.body;

    if (!content?.trim()) {
      return next(new ErrorHandler(400, "Reply content is required."));
    }
    if (!postId || !authorId) {
      return next(
        new ErrorHandler(
          400,
          "Unable to add reply — missing post or user information."
        )
      );
    }

    const parentComment = await prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!parentComment) {
      return res
        .status(404)
        .json({ message: "The comment you're replying to no longer exists." });
    }

    await prisma.comment.create({
      data: {
        content: content.trim(),
        postId,
        authorId,
        parentId: commentId,
      },
    });

    res.status(201).json({
      success: true,
      message: "Reply added successfully.",
    });
  }
);

export const DeleteComment = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const commentId = req.params.commentId as string;
    const userId = req.user?.id;

    if (!commentId || !userId) {
      return next(new ErrorHandler(400, "Missing required fields"));
    }

    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment) {
      return next(new ErrorHandler(404, "Comment not found"));
    }

    if (comment.authorId !== userId && req.role !== "ADMIN") {
      return next(
        new ErrorHandler(403, "Not authorized to delete this comment")
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.comment.deleteMany({ where: { parentId: commentId } });
      await tx.comment.delete({ where: { id: commentId } });
    });

    res.status(200).json({
      success: true,
      message: "Comment deleted successfully",
    });
  }
);

// ──────────────── Author Post & Draft Management ────────────────
export const GetMyEditablePost = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const slug = req.params.slug as string;
    const userId = req.user?.id;
    const teamId = req.teamId;

    if (!slug || !userId || !teamId) {
      return next(new ErrorHandler(400, "Missing required parameters"));
    }

    const post = await prisma.post.findFirst({
      where: { slug, teamId },
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        content: true,
        image: true,
        published: true,
        authorId: true,
        tags: {
          select: {
            tag: { select: { name: true } },
          },
        },
      },
    });

    if (!post) {
      return next(new ErrorHandler(404, "Post not found"));
    }

    if (post.authorId !== userId && req.role !== "ADMIN") {
      return next(new ErrorHandler(403, "Not authorized to edit this post"));
    }

    res.status(200).json({
      success: true,
      post: {
        ...post,
        tags: post.tags.map((t) => t.tag.name),
      },
    });
  }
);

export const UpdateMyPost = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const slug = req.params.slug as string;
    const userId = req.user?.id;
    const teamId = req.teamId;

    const { title, excerpt, content, coverImage, image, tags, isDraft } =
      req.body as {
        title?: string;
        excerpt?: string;
        content?: string;
        coverImage?: string | null;
        image?: string | null;
        tags?: string[];
        isDraft?: boolean;
      };

    if (!slug) {
      return next(new ErrorHandler(400, "Slug is required"));
    }

    const post = await prisma.post.findFirst({
      where: { slug, teamId: teamId! },
    });

    if (!post) {
      return next(new ErrorHandler(404, "Post not found in your team"));
    }

    if (post.authorId !== userId && req.role !== "ADMIN") {
      return next(new ErrorHandler(403, "Not authorized to update this post"));
    }

    let newSlug = post.slug;
    if (title && title.trim() !== post.title) {
      const candidate =
        slugify.default(title, { lower: true, strict: true }) || "post";
      const slugExists = await prisma.post.findFirst({
        where: { slug: candidate, teamId: teamId!, NOT: { id: post.id } },
      });
      newSlug = slugExists ? `${candidate}-${nanoid(6)}` : candidate;
    }

    const resolvedImage =
      coverImage !== undefined ? coverImage : image !== undefined ? image : undefined;

    const updateData: {
      title?: string;
      slug: string;
      excerpt?: string | null;
      content?: string;
      readTime?: string;
      image?: string | null;
      published?: boolean;
      publishedAt?: Date | null;
      updatedAt: Date;
    } = {
      slug: newSlug,
      updatedAt: new Date(),
    };

    if (title !== undefined) updateData.title = title.trim();
    if (excerpt !== undefined) updateData.excerpt = excerpt.trim();
    if (content !== undefined) {
      updateData.content = content.trim();
      updateData.readTime = calculateReadTime(content);
    }
    if (resolvedImage !== undefined) updateData.image = resolvedImage;
    if (typeof isDraft === "boolean") {
      updateData.published = !isDraft;
      if (!isDraft && !post.publishedAt) {
        updateData.publishedAt = new Date();
      } else if (isDraft) {
        updateData.publishedAt = null;
      }
    }

    const updatedPost = await prisma.$transaction(async (tx) => {
      const saved = await tx.post.update({
        where: { id: post.id },
        data: updateData,
      });

      if (tags && Array.isArray(tags)) {
        await tx.postOnTag.deleteMany({ where: { postId: post.id } });

        for (const tagName of tags) {
          const cleanTag = tagName.trim();
          if (!cleanTag) continue;
          const tag = await tx.tag.upsert({
            where: {
              name_teamId: { name: cleanTag, teamId: teamId! },
            },
            update: {
              usageCount: { increment: 1 },
            },
            create: {
              name: cleanTag,
              teamId: teamId!,
              usageCount: 1,
            },
          });

          await tx.postOnTag.create({
            data: {
              postId: post.id,
              tagId: tag.id,
            },
          });
        }
      }

      return saved;
    });

    return res.status(200).json({
      success: true,
      message:
        isDraft === true
          ? "Draft updated successfully"
          : "Post updated successfully",
      data: updatedPost,
    });
  }
);

export const GetMyPost = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.user?.id;
    const teamId = req.teamId;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    if (!userId || !teamId) {
      return next(
        new ErrorHandler(400, "Unauthorized or missing team/subdomain")
      );
    }

    const posts = await prisma.post.findMany({
      where: {
        authorId: userId,
        teamId,
        published: true,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        image: true,
        excerpt: true,
        published: true,
        publishedAt: true,
        readTime: true,
        createdAt: true,
        updatedAt: true,
        author: {
          select: { id: true, fullName: true, image: true },
        },
        _count: {
          select: { comments: true, likes: true },
        },
      },
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    });

    const total = await prisma.post.count({
      where: { authorId: userId, teamId, published: true },
    });

    return res.status(200).json({
      success: true,
      message: "My posts fetched successfully",
      posts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  }
);

export const GetMyDrafts = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.user?.id;
    const teamId = req.teamId;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    if (!userId || !teamId) {
      return next(
        new ErrorHandler(400, "Unauthorized or missing team/subdomain")
      );
    }

    const drafts = await prisma.post.findMany({
      where: {
        authorId: userId,
        teamId,
        published: false,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        image: true,
        excerpt: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { comments: true, likes: true },
        },
      },
      skip,
      take: limit,
      orderBy: { updatedAt: "desc" },
    });

    const total = await prisma.post.count({
      where: { authorId: userId, teamId, published: false },
    });

    return res.status(200).json({
      success: true,
      message: "My drafts fetched successfully",
      drafts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  }
);

export const PublishDraft = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const slug = req.params.slug as string;
    const userId = req.user?.id;
    const teamId = req.teamId;

    if (!slug || !userId || !teamId) {
      return next(new ErrorHandler(400, "Slug is required"));
    }

    const post = await prisma.post.findFirst({
      where: { slug, teamId },
    });

    if (!post) {
      return next(new ErrorHandler(404, "Draft not found"));
    }

    if (post.authorId !== userId && req.role !== "ADMIN") {
      return next(new ErrorHandler(403, "Not authorized"));
    }

    const updatedPost = await prisma.post.update({
      where: { id: post.id },
      data: {
        published: true,
        publishedAt: new Date(),
      },
    });

    res.status(200).json({
      success: true,
      message: "Draft published successfully",
      data: updatedPost,
    });
  }
);

export const DeleteMyPost = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const slug = req.params.slug as string;
    const userId = req.user?.id;
    const teamId = req.teamId;

    if (!slug) {
      return next(new ErrorHandler(400, "Slug is required"));
    }

    const post = await prisma.post.findFirst({
      where: {
        slug,
        teamId: teamId!,
      },
    });

    if (!post) {
      return next(new ErrorHandler(404, "Post not found in your team"));
    }

    if (post.authorId !== userId && req.role !== "ADMIN") {
      return next(new ErrorHandler(403, "Not authorized to delete this post"));
    }

    await prisma.$transaction(async (tx) => {
      await tx.postOnTag.deleteMany({ where: { postId: post.id } });
      await tx.like.deleteMany({ where: { postId: post.id } });
      await tx.bookmark.deleteMany({ where: { postId: post.id } });
      await tx.comment.deleteMany({
        where: { postId: post.id, parentId: { not: null } },
      });
      await tx.comment.deleteMany({ where: { postId: post.id } });
      await tx.post.delete({ where: { id: post.id } });
    });

    return res.status(200).json({
      success: true,
      message: "Post deleted successfully",
    });
  }
);

// ──────────────── AWS S3 Presigned Upload ────────────────
export const PresignedUrl = TryCatch(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { filetype } = req.body as { filetype?: string };
    const ext = filetype || "png";
    const filename = `${req.subdomain}/${Date.now()}.${ext}`;
    const url = await CreatePresignedUrl(filename);
    res.status(200).json({
      success: true,
      url,
      filename,
    });
  }
);

// ──────────────── AWS DynamoDB Analytics Endpoints ────────────────
export const GetPostViewAnalytics = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const postId = req.params.postId as string;

    if (!postId) {
      return next(new ErrorHandler(400, "Post ID is required"));
    }

    const analytics = await getPostAnalytics(postId);

    res.json({
      success: true,
      postId,
      analytics,
    });
  }
);

export const GetTeamViewAnalytics = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const subDomain = req.params.subDomain as string;

    const team = await prisma.team.findUnique({
      where: { subdomain: subDomain },
      select: { id: true },
    });

    if (!team) return next(new ErrorHandler(404, "Team not found"));

    const analytics = await getTeamAnalytics(team.id);

    res.json({
      success: true,
      teamId: team.id,
      analytics,
    });
  }
);

// ──────────────── Bookmarks & Likes ────────────────
export const toggleBookmark = TryCatch(async (req, res, next) => {
  const { postId } = req.body as { postId?: string };
  const user = req.user;

  if (!user || !postId) {
    return next(new ErrorHandler(400, "User and postId are required"));
  }

  const existing = await prisma.bookmark.findUnique({
    where: {
      userId_postId: { userId: user.id, postId },
    },
  });

  if (existing) {
    await prisma.bookmark.delete({
      where: {
        userId_postId: { userId: user.id, postId },
      },
    });

    return res.json({ bookmarked: false, message: "Bookmark removed" });
  }

  await prisma.bookmark.create({
    data: {
      userId: user.id,
      postId,
    },
  });

  return res.json({ bookmarked: true, message: "Bookmarked" });
});

export const toggleLike = TryCatch(async (req, res, next) => {
  const { postId } = req.body as { postId?: string };
  const user = req.user;

  if (!user || !postId) {
    return next(new ErrorHandler(400, "User and postId are required"));
  }

  const existing = await prisma.like.findUnique({
    where: {
      userId_postId: { userId: user.id, postId },
    },
  });

  if (existing) {
    await prisma.like.delete({
      where: {
        userId_postId: { userId: user.id, postId },
      },
    });

    return res.json({ liked: false, message: "Like removed" });
  }

  await prisma.like.create({
    data: {
      userId: user.id,
      postId,
    },
  });

  return res.json({ liked: true, message: "Liked" });
});

export const GetBookmarks = TryCatch(
  async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.user?.id;
    const teamId = req.teamId;
    if (!userId || !teamId) {
      return next(new ErrorHandler(401, "Unauthorized"));
    }

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const where = {
      userId,
      post: { teamId, published: true },
    };

    const [bookmarks, total] = await Promise.all([
      prisma.bookmark.findMany({
        where,
        include: {
          post: {
            select: {
              id: true,
              title: true,
              slug: true,
              image: true,
              excerpt: true,
              createdAt: true,
              author: { select: { fullName: true, image: true } },
              tags: { select: { tag: { select: { name: true } } } },
            },
          },
        },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.bookmark.count({ where }),
    ]);

    res.status(200).json({
      success: true,
      bookmarks: bookmarks.map((b) => ({
        id: b.id,
        postId: b.postId,
        createdAt: b.createdAt,
        post: {
          ...b.post,
          tags: b.post.tags.map((t) => t.tag.name),
        },
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  }
);
