import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export interface PlanItem {
  id: string;
  name: string;
  type: "FREE" | "PRO" | "ENTERPRISE";
  priceMonthly: number;
  stripePriceId: string | null;
  maxMembers: number;
  maxPosts: number;
  storageLimitMb: number;
  features: string[];
}

export interface SubscriptionItem {
  id: string;
  teamId: string;
  planId: string;
  status: string;
  stripeSubscriptionId: string | null;
  stripeCustomerId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  plan: PlanItem;
}

export interface InvoiceItem {
  id: string;
  date: string;
  amountPaid: number;
  currency: string;
  status: string | null;
  planName: string;
  invoicePdf: string | null;
  hostedInvoiceUrl: string | null;
}

const paymentApi = createApi({
  reducerPath: "paymentApi",
  baseQuery: fetchBaseQuery({
    baseUrl: import.meta.env.VITE_API_URL as string,
    credentials: "include",
  }),
  tagTypes: ["Plans", "Subscription", "Invoices"],
  endpoints: (builder) => ({
    getPlans: builder.query<{ success: boolean; plans: PlanItem[] }, void>({
      query: () => ({
        url: "/payment/plans",
        method: "GET",
      }),
      providesTags: ["Plans"],
    }),

    getSubscription: builder.query<
      {
        success: boolean;
        subscription: SubscriptionItem | null;
        plan: PlanItem | null;
        isFreePlan: boolean;
      },
      void
    >({
      query: () => ({
        url: "/payment/subscription",
        method: "GET",
      }),
      providesTags: ["Subscription"],
    }),

    createCheckoutSession: builder.mutation<
      { success: boolean; url: string | null; sessionId: string },
      { planId: string }
    >({
      query: (body) => ({
        url: "/payment/create-checkout",
        method: "POST",
        body,
      }),
    }),

    confirmCheckoutSession: builder.mutation<
      { success: boolean; message: string; subscription: SubscriptionItem; plan: PlanItem },
      { sessionId: string }
    >({
      query: (body) => ({
        url: "/payment/confirm-checkout",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Subscription", "Invoices"],
    }),

    cancelSubscription: builder.mutation<
      { success: boolean; message: string },
      void
    >({
      query: () => ({
        url: "/payment/cancel",
        method: "POST",
      }),
      invalidatesTags: ["Subscription"],
    }),

    getInvoices: builder.query<
      { success: boolean; invoices: InvoiceItem[] },
      void
    >({
      query: () => ({
        url: "/payment/invoices",
        method: "GET",
      }),
      providesTags: ["Invoices"],
    }),
  }),
});

export const {
  useGetPlansQuery,
  useGetSubscriptionQuery,
  useCreateCheckoutSessionMutation,
  useConfirmCheckoutSessionMutation,
  useCancelSubscriptionMutation,
  useGetInvoicesQuery,
} = paymentApi;
export default paymentApi;
