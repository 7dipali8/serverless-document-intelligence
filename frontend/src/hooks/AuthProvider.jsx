import { useCallback, useMemo, useState } from "react";
import {
  loginUser,
  logoutUser,
  registerUser,
  updateProfile,
} from "../api/auth";
import { AuthContext } from "./contexts";

export function AuthProvider({ children }) {
  // Session token and user profile remain strictly in React memory.
  const [authState, setAuthState] = useState({
    isAuthenticated: false,
    user: null,
    username: "",
    authHeader: null,
  });

  const register = useCallback(async ({ fullName, email, password }) => {
    return registerUser({ fullName, email, password });
  }, []);

  const login = useCallback(async (email, password) => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      throw new Error("Email address and password are required.");
    }

    const res = await loginUser({ email: trimmedEmail, password });
    const header = `Bearer ${res.access_token}`;
    const user = res.user;

    setAuthState({
      isAuthenticated: true,
      user,
      username: user?.full_name || user?.email || trimmedEmail,
      authHeader: header,
    });
    return user;
  }, []);

  const updateUserName = useCallback(
    async (fullName) => {
      if (!authState.authHeader) {
        throw new Error("Not authenticated.");
      }
      const updated = await updateProfile({ fullName }, authState.authHeader);
      setAuthState((prev) => ({
        ...prev,
        user: updated,
        username: updated?.full_name || updated?.email || prev.username,
      }));
      return updated;
    },
    [authState.authHeader]
  );

  const logout = useCallback(() => {
    const header = authState.authHeader;
    setAuthState({
      isAuthenticated: false,
      user: null,
      username: "",
      authHeader: null,
    });
    if (header) {
      logoutUser(header).catch(() => {});
    }
  }, [authState.authHeader]);

  const value = useMemo(
    () => ({
      ...authState,
      register,
      login,
      updateUserName,
      logout,
    }),
    [authState, register, login, updateUserName, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
