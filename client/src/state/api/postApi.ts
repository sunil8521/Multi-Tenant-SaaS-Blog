import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

//------------------------------
interface PostImageResponse {
  success: boolean;
  signature: string;
  timestamp: number;
  folder: string;
  apiKey: string;
  cloudName: string;
}
// No request type needed — we send FormData directly
interface CreatePostRequest {
  title: string;
  excerpt: string;
  content: string;
  tags: string[];
  coverImage: string | null;
}
interface CreatePostResponse {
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
}
interface GetSinglePostRequest {
  subDomain: string;
  slug: string;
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

interface myPosts{
  id: string;
  title: string;
  excerpt: string;
  slug: string;
  image: string | null;
  createdAt: string;
  updatedAt: string;
  _count: {
    likes: number;
    comments: number;
  };
}
interface GetMyPostResponse {
  success: boolean;
  message: string;
  posts: myPosts[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface GetBookmarksResponse {
  success: boolean;
  bookmarks: any[]; // Or more specific type
}

interface GetDraftsResponse {
  success: boolean;
  drafts: any[]; // Or more specific type
}

interface PublishDraftResponse {
  success: boolean;
  message: string;
}

interface DeletePostResponse {
  success: boolean;
  message: string;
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
    "Drafts"
  ],
  endpoints: (builder) => ({
    getUploadSignature: builder.query<PostImageResponse, void>({
      query: () => ({
        url: "/post/upload-signature",
        method: "GET",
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
        "Drafts"
      ]
    }),
    deletePost: builder.mutation<DeletePostResponse, string>({
      query: (slug) => ({
        url: `/post/delete/${slug}`,
        method: "DELETE",
      }),
      invalidatesTags: [
        { type: "Posts", id: "LIST" },
        { type: "MyPosts", id: "LIST" },
        "Drafts"
      ]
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
            providesTags: [{ type: "Posts", id: "LIST" }]

    }),
    getSinglePost: builder.query<GetSinglePostResponse, GetSinglePostRequest>({
      query: ({ subDomain, slug }) => ({
        url: `/post/get/${subDomain}/${slug}`,
        method: "GET",
      }),
            providesTags: (_r, _e, { slug }) => [{ type: "SinglePost", id: slug }]

    }),

    getAllTags: builder.query<GetAllTagsResponse, GetAllTagsRequest>({
      query: ({ subDomain }) => ({
        url: `/post/get-tags/${subDomain}`,
        method: "GET",
      }),
            providesTags: [{ type: "Tags", id: "LIST" }]

    }),
    getPostComments: builder.query<GetPostCommentsResponse,GetPostCommentsRequest>({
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
        { type: "Comments", id: postId }
      ]
    }),
    getCommentReplies: builder.query<GetReplyCommentsResponse,GetReplyCommentsRequest>({
      query: ({ postId, commentId }) => ({
        url: `/post/get-replies/${postId}/${commentId}`,
        method: "GET",
      }),
       providesTags: (_r, _e, { commentId }) => [
        { type: "Replies", id: commentId }
      ]
    }),

    createPostComment: builder.mutation<CreatePostCommentResponse, CreatePostCommentRequest>({
          query: ({ postId, data }) => ({
        url: `/post/add-comments/${postId}`,
        method: "POST",
        body: data,
      }),
       invalidatesTags: (_r, _e, { postId }) => [
        { type: "Comments", id: postId }
      ]
    }),
    createCommentReply: builder.mutation<CreateCommentReplyResponse, CreateCommentReplyRequest>({
      query: ({ postId, commentId, data }) => ({
        url: `/post/add-replies/${postId}/${commentId}`,
        method: "POST",
        body: data
      }),
       invalidatesTags: (_r, _e, { commentId }) => [
        { type: "Replies", id: commentId }
      ]
     }),
     GetMyPost: builder.query<GetMyPostResponse, void>({
      query: () => ({
        url: `/post/get-my`,
        method: "GET",
      }),
            providesTags: [{ type: "MyPosts", id: "LIST" }]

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
      invalidatesTags: ["Drafts", { type: "MyPosts", id: "LIST" }],
     }),
     BookmarkPost: builder.mutation<{ bookmarked: boolean; message: string }, { postId: string }>({
      query: ({ postId }) => ({
        url: `/post/bookmark-post`,
        method: "POST",
        body: { postId },
      }),
      //  invalidatesTags: (_r, _e, { postId }) => [
      //   { type: "SinglePost", id: postId }
      // ]
      invalidatesTags: ["Bookmarks"]
     }),
     LikePost: builder.mutation<{ liked: boolean; message: string }, { postId: string }>({
      query: ({ postId }) => ({
        url: `/post/like-post`,
        method: "POST",
        body: { postId },
      }),
      invalidatesTags: (_r, _e, { postId }) => [
        { type: "SinglePost", id: postId }
      ]
     }),



  }),
});

export const {
  useGetUploadSignatureQuery,
  useLazyGetUploadSignatureQuery,
  useCreatePostMutation,
  useGetAllPostQuery,
  useGetAllTagsQuery,
  useGetSinglePostQuery,
  useGetPostCommentsQuery,
  useCreatePostCommentMutation,
  useCreateCommentReplyMutation,
  useLazyGetCommentRepliesQuery,
  useGetMyPostQuery,
  useGetBookmarksQuery,
  useGetMyDraftsQuery,
  usePublishDraftMutation,
  useDeletePostMutation,
  useBookmarkPostMutation,
  useLikePostMutation
} = postApi;
export default postApi;
