import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export interface DashboardRecentPost {
  id: string;
  title: string;
  slug: string;
  published: boolean;
  readTime: string | null;
  updatedAt: string;
  author: {
    id: string;
    fullName: string;
    image: string | null;
  };
  _count: {
    likes: number;
    comments: number;
  };
}

interface DashboardStatsResponse {
  success: boolean;
  stats: {
    totalUsers: number;
    totalPosts: number;
    totalDrafts: number;
    totalViews: number;
  };
  recentPosts: DashboardRecentPost[];
}

export interface TeamUser {
  id: string;
  fullName: string;
  email: string;
  image: string | null;
  jobTitle: string | null;
  createdAt: string;
  postsCount: number;
  role: "ADMIN" | "MEMBER";
}

interface TeamUsersResponse {
  success: boolean;
  users: TeamUser[];
}

export interface TeamInvite {
  id: string;
  email: string;
  role: "ADMIN" | "MEMBER";
  createdAt: string;
  invitedBy: {
    fullName: string;
  };
}

interface TeamInvitesResponse {
  success: boolean;
  invites: TeamInvite[];
}

interface RemoveUserResponse {
  success: boolean;
  message: string;
}

interface ChangeRoleRequest {
  userId: string;
  role: string;
}

interface ChangeRoleResponse {
  success: boolean;
  message: string;
}

interface TeamSettingsResponse {
  success: boolean;
  team: {
    id: string;
    name: string;
    subdomain: string;
    description: string | null;
    category: string | null;
    ownerId: string;
    createdAt: string;
  };
}

interface UpdateSettingsRequest {
  name?: string;
  category?: string;
  description?: string;
}

interface UpdateSettingsResponse {
  success: boolean;
  message: string;
  team: TeamSettingsResponse["team"];
}

const teamApi = createApi({
  reducerPath: "teamApi",
  baseQuery: fetchBaseQuery({
    baseUrl: import.meta.env.VITE_API_URL as string,
    credentials: "include",
  }),
  tagTypes: ["TeamStats", "TeamUsers", "TeamInvites", "TeamSettings"],

  endpoints: (builder) => ({
    getDashboardStats: builder.query<DashboardStatsResponse, void>({
      query: () => ({
        url: "/team/stats",
        method: "GET",
      }),
      providesTags: ["TeamStats"],
    }),

    getAllTeamUsers: builder.query<TeamUsersResponse, void>({
      query: () => ({
        url: "/team/users",
        method: "GET",
      }),
      providesTags: ["TeamUsers"],
    }),

    getTeamInvites: builder.query<TeamInvitesResponse, void>({
      query: () => ({
        url: "/team/invites",
        method: "GET",
      }),
      providesTags: ["TeamInvites"],
    }),

    cancelTeamInvite: builder.mutation<{ success: boolean; message: string }, string>({
      query: (inviteId) => ({
        url: `/team/invites/${inviteId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["TeamInvites"],
    }),

    removeTeamUser: builder.mutation<RemoveUserResponse, string>({
      query: (userId) => ({
        url: `/team/users/${userId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["TeamUsers", "TeamStats"],
    }),

    changeTeamMemberRole: builder.mutation<ChangeRoleResponse, ChangeRoleRequest>({
      query: ({ userId, role }) => ({
        url: `/team/users/${userId}/role`,
        method: "PUT",
        body: { role },
      }),
      invalidatesTags: ["TeamUsers"],
    }),

    getTeamSettings: builder.query<TeamSettingsResponse, void>({
      query: () => ({
        url: "/team/settings",
        method: "GET",
      }),
      providesTags: ["TeamSettings"],
    }),

    updateTeamSettings: builder.mutation<UpdateSettingsResponse, UpdateSettingsRequest>({
      query: (data) => ({
        url: "/team/settings",
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["TeamSettings"],
    }),
  }),
});

export const {
  useGetDashboardStatsQuery,
  useGetAllTeamUsersQuery,
  useGetTeamInvitesQuery,
  useCancelTeamInviteMutation,
  useRemoveTeamUserMutation,
  useChangeTeamMemberRoleMutation,
  useGetTeamSettingsQuery,
  useUpdateTeamSettingsMutation,
} = teamApi;
export default teamApi;
