import { configureStore } from "@reduxjs/toolkit";
import authSlice from "./slices/authSlice";
import bookmarkSlice from "./slices/bookmarkSlice";
import authApi from "./api/userApi";
import postApi from "./api/postApi";
import teamApi from "./api/teamApi";
import paymentApi from "./api/paymentApi";

const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    bookmark: bookmarkSlice.reducer,
    [authApi.reducerPath]: authApi.reducer,
    [postApi.reducerPath]: postApi.reducer,
    [teamApi.reducerPath]: teamApi.reducer,
    [paymentApi.reducerPath]: paymentApi.reducer,
  },

  middleware: (m) =>
    m().concat(
      authApi.middleware,
      postApi.middleware,
      teamApi.middleware,
      paymentApi.middleware
    ),
});
export default store;
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
