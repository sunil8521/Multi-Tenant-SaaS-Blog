import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

//------------------------------
interface PostImageResponse {
  success: boolean;
  url: string | null;
  filename: string;
}
interface PostImageRequest {
  filetype: string;
}
//------------------------------
interface CreatePostRequest {
  title: string;
  excerpt: string;
  content: string;
  tags: string[];
  coverImage: string | null;
  isDraft?: boolean;
}
interface CreatePostResponse {
  success: boolean;
  message: string;
}

interface UpdatePostRequest {
  slug: string;
  data: {
    title?: string;
    excerpt?: string;
    content?: string;
    tags?: string[];
    coverImage?: string | null;
    isDraft?: boolean;
  };
}
interface UpdatePostResponse {
  success: boolean;
  message: string;
}

//------------------------------
interface QueryParams {
  page?: number;
  limit?: number;
  search?: string;
  tag?: string;
}
export interface Post {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  slug: string;
  image: string | null;
  readTime: string;
  publishedAt: string;
  featured: boolean;
  isLiked?: boolean;
  isBookmarked?: boolean;
  author: {
    id: string;
    fullName: string;
    image: string | null;
    email: string;
  };
  commentCount: number;
  likeCount: number;
  tags: string[];
}

interface GetAllPostResponse {
  posts: Post[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
interface GetAllPostRequest extends QueryParams {
  subDomain: string;
}
//------------------------------

interface GetAllTagsRequest {
  subDomain: string;
}
interface GetAllTagsResponse {
  success: boolean;
  tags: { name: string; usageCount: number }[];
  trendingTags: { name: string; usageCount: number }[];
}
//-----------
interface GetSinglePostResponse extends Post {
  isLiked: boolean;
  isBookmarked: boolean;
  viewCount: number;
}
interface GetSinglePostRequest {
  subDomain: string;
  slug: string;
}

interface EditablePostResponse {
  success: boolean;
  post: {
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    content: string;
    image: string | null;
    published: boolean;
    tags: string[];
  };
}
//------------------------------
interface GetPostCommentsRequest {
  postId: string;
  page?: number;
  limit?: number;
}
interface CommentType {
  id: string;
  content: string;
  createdAt: string;
  author: {
    id?: string;
    fullName: string;
    image: string | null;
  };
  _count: {
    replies: number;
  };
}
interface GetPostCommentsResponse {
  success: boolean;
  comments: CommentType[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
  };
}
//------------------------------
interface CreatePostCommentRequest {
  postId: string;
  data: {
    content: string;
    authorId: string;
  };
}
interface CreatePostCommentResponse {
  success: boolean;
  message: string;
}
//------------------------------
interface CreateCommentReplyRequest {
  postId: string;
  commentId: string;
  data: {
    content: string;
    authorId: string;
  };
}
interface CreateCommentReplyResponse {
  success: boolean;
  message: string;
}
//------------------------------

interface GetReplyCommentsRequest {
  postId: string;
  commentId: string;
}
interface GetReplyCommentsResponse {
  success: boolean;
  replies: CommentType[];
}
//------------------------------

export interface MyPostItem {
  id: string;
  title: string;
  excerpt: string | null;
  slug: string;
  image: string | null;
  published?: boolean;
  publishedAt?: string | null;
  readTime?: string | null;
  createdAt: string;
  updatedAt: string;
  author?: {
    id: string;
    fullName: string;
    image: string | null;
  };
  _count: {
    likes: number;
    comments: number;
  };
}
interface GetMyPostResponse {
  success: boolean;
  message: string;
  posts: MyPostItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface BookmarkItem {
  id: string;
  postId: string;
  createdAt: string;
  post: {
    id: string;
    title: string;
    slug: string;
    image: string | null;
    excerpt: string | null;
    createdAt: string;
    author: {
      fullName: string;
      image: string | null;
    };
    tags: string[];
  };
}

interface GetBookmarksResponse {
  success: boolean;
  bookmarks: BookmarkItem[];
}

interface GetDraftsResponse {
  success: boolean;
  drafts: MyPostItem[];
}

interface PublishDraftResponse {
  success: boolean;
  message: string;
}

interface DeletePostResponse {
  success: boolean;
  message: string;
}

interface PostViewAnalyticsResponse {
  success: boolean;
  postId: string;
  analytics: {
    totalViews: number;
    viewsLast24h: number;
    viewsLast7d: number;
  };
}

interface TeamViewAnalyticsResponse {
  success: boolean;
  teamId: string;
  analytics: {
    totalTeamViews: number;
  };
}

const postApi = createApi({
  reducerPath: "postApi",
  baseQuery: fetchBaseQuery({
    baseUrl: import.meta.env.VITE_API_URL as string,
    credentials: "include",
  }),
  tagTypes: [
    "Posts",
    "SinglePost",
    "Tags",
    "Comments",
    "Replies",
    "MyPosts",
    "Bookmarks",
    "Drafts",
  ],
  endpoints: (builder) => ({
    postImage: builder.mutation<PostImageResponse, PostImageRequest>({
      query: (data) => ({
        url: "/post/presign",
        method: "POST",
        body: data,
      }),
    }),
    createPost: builder.mutation<CreatePostResponse, CreatePostRequest>({
      query: (data) => ({
        url: "/post/create",
        method: "POST",
        body: data,
      }),
      invalidatesTags: [
        { type: "Posts", id: "LIST" },
        { type: "MyPosts", id: "LIST" },
        "Drafts",
      ],
    }),
    updatePost: builder.mutation<UpdatePostResponse, UpdatePostRequest>({
      query: ({ slug, data }) => ({
        url: `/post/update/${slug}`,
        method: "PUT",
        body: data,
      }),
      invalidatesTags: (_r, _e, { slug }) => [
        { type: "Posts", id: "LIST" },
        { type: "MyPosts", id: "LIST" },
        { type: "SinglePost", id: slug },
        "Drafts",
      ],
    }),
    deletePost: builder.mutation<DeletePostResponse, string>({
      query: (slug) => ({
        url: `/post/delete/${slug}`,
        method: "DELETE",
      }),
      invalidatesTags: [
        { type: "Posts", id: "LIST" },
        { type: "MyPosts", id: "LIST" },
        "Drafts",
        "Bookmarks",
      ],
    }),
    getMyEditablePost: builder.query<EditablePostResponse, string>({
      query: (slug) => ({
        url: `/post/my/${slug}`,
        method: "GET",
      }),
    }),
    getAllPost: builder.query<GetAllPostResponse, GetAllPostRequest>({
      query: ({ page, limit, subDomain, search, tag }) => {
        const data: QueryParams = {};
        if (page) data["page"] = page;
        if (limit) data["limit"] = limit;
        if (search) data["search"] = search;
        if (tag) data["tag"] = tag;

        const queryString = new URLSearchParams(
          data as Record<string, string>
        ).toString();
        return {
          url: `/post/getall/${subDomain}?${queryString}`,
          method: "GET",
        };
      },
      providesTags: [{ type: "Posts", id: "LIST" }],
    }),
    getSinglePost: builder.query<GetSinglePostResponse, GetSinglePostRequest>({
      query: ({ subDomain, slug }) => ({
        url: `/post/get/${subDomain}/${slug}`,
        method: "GET",
      }),
      providesTags: (_r, _e, { slug }) => [{ type: "SinglePost", id: slug }],
    }),
    getAllTags: builder.query<GetAllTagsResponse, GetAllTagsRequest>({
      query: ({ subDomain }) => ({
        url: `/post/get-tags/${subDomain}`,
        method: "GET",
      }),
      providesTags: [{ type: "Tags", id: "LIST" }],
    }),
    getPostComments: builder.query<
      GetPostCommentsResponse,
      GetPostCommentsRequest
    >({
      query: ({ postId, page, limit }) => {
        const data: QueryParams = {};
        if (page) data["page"] = page;
        if (limit) data["limit"] = limit;

        const queryString = new URLSearchParams(
          data as Record<string, string>
        ).toString();
        return {
          url: `/post/get-comments/${postId}?${queryString}`,
          method: "GET",
        };
      },
      providesTags: (_r, _e, { postId }) => [
        { type: "Comments", id: postId },
      ],
    }),
    getCommentReplies: builder.query<
      GetReplyCommentsResponse,
      GetReplyCommentsRequest
    >({
      query: ({ postId, commentId }) => ({
        url: `/post/get-replies/${postId}/${commentId}`,
        method: "GET",
      }),
      providesTags: (_r, _e, { commentId }) => [
        { type: "Replies", id: commentId },
      ],
    }),
    createPostComment: builder.mutation<
      CreatePostCommentResponse,
      CreatePostCommentRequest
    >({
      query: ({ postId, data }) => ({
        url: `/post/add-comments/${postId}`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: (_r, _e, { postId }) => [
        { type: "Comments", id: postId },
      ],
    }),
    createCommentReply: builder.mutation<
      CreateCommentReplyResponse,
      CreateCommentReplyRequest
    >({
      query: ({ postId, commentId, data }) => ({
        url: `/post/add-replies/${postId}/${commentId}`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: (_r, _e, { commentId }) => [
        { type: "Replies", id: commentId },
      ],
    }),
    deleteComment: builder.mutation<
      { success: boolean; message: string },
      { commentId: string; postId: string }
    >({
      query: ({ commentId }) => ({
        url: `/post/comment/${commentId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_r, _e, { postId }) => [
        { type: "Comments", id: postId },
      ],
    }),
    GetMyPost: builder.query<GetMyPostResponse, void>({
      query: () => ({
        url: `/post/get-my`,
        method: "GET",
      }),
      providesTags: [{ type: "MyPosts", id: "LIST" }],
    }),
    getBookmarks: builder.query<GetBookmarksResponse, void>({
      query: () => ({
        url: `/post/bookmarks`,
        method: "GET",
      }),
      providesTags: ["Bookmarks"],
    }),
    getMyDrafts: builder.query<GetDraftsResponse, void>({
      query: () => ({
        url: `/post/drafts`,
        method: "GET",
      }),
      providesTags: ["Drafts"],
    }),
    publishDraft: builder.mutation<PublishDraftResponse, string>({
      query: (slug) => ({
        url: `/post/publish-draft/${slug}`,
        method: "POST",
      }),
      invalidatesTags: [
        "Drafts",
        { type: "Posts", id: "LIST" },
        { type: "MyPosts", id: "LIST" },
      ],
    }),
    BookmarkPost: builder.mutation<
      { bookmarked: boolean; message: string },
      { postId: string }
    >({
      query: ({ postId }) => ({
        url: `/post/bookmark-post`,
        method: "POST",
        body: { postId },
      }),
      invalidatesTags: ["Bookmarks", { type: "Posts", id: "LIST" }],
    }),
    LikePost: builder.mutation<
      { liked: boolean; message: string },
      { postId: string; slug?: string }
    >({
      query: ({ postId }) => ({
        url: `/post/like-post`,
        method: "POST",
        body: { postId },
      }),
      invalidatesTags: (_r, _e, { slug }) => [
        { type: "Posts", id: "LIST" },
        ...(slug ? [{ type: "SinglePost" as const, id: slug }] : []),
      ],
    }),
    getPostViewAnalytics: builder.query<PostViewAnalyticsResponse, string>({
      query: (postId) => ({
        url: `/post/analytics/post/${postId}`,
        method: "GET",
      }),
    }),
    getTeamViewAnalytics: builder.query<TeamViewAnalyticsResponse, string>({
      query: (subDomain) => ({
        url: `/post/analytics/team/${subDomain}`,
        method: "GET",
      }),
    }),
  }),
});

export const {
  usePostImageMutation,
  useCreatePostMutation,
  useUpdatePostMutation,
  useDeletePostMutation,
  useLazyGetMyEditablePostQuery,
  useGetMyEditablePostQuery,
  useGetAllPostQuery,
  useGetAllTagsQuery,
  useGetSinglePostQuery,
  useGetPostCommentsQuery,
  useCreatePostCommentMutation,
  useCreateCommentReplyMutation,
  useDeleteCommentMutation,
  useLazyGetCommentRepliesQuery,
  useGetMyPostQuery,
  useGetBookmarksQuery,
  useGetMyDraftsQuery,
  usePublishDraftMutation,
  useBookmarkPostMutation,
  useLikePostMutation,
  useGetPostViewAnalyticsQuery,
  useGetTeamViewAnalyticsQuery,
} = postApi;
export default postApi;
