import { apiRequest } from "./client";

export async function registerUser({ fullName, email, password }, signal = null) {
  return apiRequest("/auth/register", {
    method: "POST",
    signal,
    body: {
      full_name: fullName,
      email,
      password,
    },
  });
}

export async function loginUser({ email, password }, signal = null) {
  return apiRequest("/auth/login", {
    method: "POST",
    signal,
    body: {
      email,
      password,
    },
  });
}

export async function logoutUser(authHeader) {
  return apiRequest("/auth/logout", {
    method: "POST",
    authHeader,
  });
}

export async function fetchProfile(authHeader, signal = null) {
  return apiRequest("/auth/me", {
    method: "GET",
    authHeader,
    signal,
  });
}

export async function updateProfile({ fullName }, authHeader, signal = null) {
  return apiRequest("/auth/me", {
    method: "PATCH",
    authHeader,
    signal,
    body: {
      full_name: fullName,
    },
  });
}
