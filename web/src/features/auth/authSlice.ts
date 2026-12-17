import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthUserDto } from '@/types/api';

interface AuthState {
  accessToken: string | null;
  user: AuthUserDto | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
}

const initialState: AuthState = {
  accessToken: null,
  user: null,
  isAuthenticated: false,
  isBootstrapping: true,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(
      state,
      action: PayloadAction<{ accessToken: string; user: AuthUserDto }>,
    ) {
      state.accessToken = action.payload.accessToken;
      state.user = action.payload.user;
      state.isAuthenticated = true;
      state.isBootstrapping = false;
    },
    setAccessToken(state, action: PayloadAction<string>) {
      state.accessToken = action.payload;
    },
    updateAuthUser(state, action: PayloadAction<Partial<AuthUserDto>>) {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    },
    clearAuth(state) {
      state.accessToken = null;
      state.user = null;
      state.isAuthenticated = false;
      state.isBootstrapping = false;
    },
    finishBootstrap(state) {
      state.isBootstrapping = false;
    },
  },
});

export const {
  setCredentials,
  setAccessToken,
  updateAuthUser,
  clearAuth,
  finishBootstrap,
} = authSlice.actions;

export default authSlice.reducer;
