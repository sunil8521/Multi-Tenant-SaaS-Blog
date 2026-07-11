import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

interface DashboardStatsResponse {
  success: boolean;
  stats: {
    totalUsers: number;
    totalPosts: number;
    totalDrafts: number;
  };
}

interface TeamUser {
  id: string;
  fullName: string;
  email: string;
  image: string | null;
  jobTitle: string | null;
  role: string;
}

interface TeamUsersResponse {
  success: boolean;
  users: TeamUser[];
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

interface UpdateSettingsRequest {
  name: string;
  category: string;
}

interface UpdateSettingsResponse {
  success: boolean;
  message: string;
  team: any;
}

const teamApi = createApi({
  reducerPath: "teamApi",
  baseQuery: fetchBaseQuery({
    baseUrl: import.meta.env.VITE_API_URL as string,
    credentials: "include",
  }),
  tagTypes: ["TeamStats", "TeamUsers", "TeamSettings"],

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
  useRemoveTeamUserMutation,
  useChangeTeamMemberRoleMutation,
  useUpdateTeamSettingsMutation,
} = teamApi;
export default teamApi;
