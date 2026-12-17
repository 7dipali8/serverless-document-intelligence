export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "/api"
).replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, { status = 0, detail = null, code = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.code = code;
  }
}

export function createBasicAuthHeader(username, password) {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `Basic ${btoa(binary)}`;
}

function sanitizeBackendMessage(status, detail) {
  if (status === 503) {
    if (
      typeof detail === "string" &&
      /authentication is not configured/i.test(detail)
    ) {
      return "Sign-in service is not configured on the server.";
    }
    return "Document history is temporarily unavailable due to a server data-access restriction.";
  }

  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }

  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const loc = Array.isArray(item.loc) ? item.loc.join(".") : "";
        return loc ? `${loc}: ${item.msg}` : item.msg;
      })
      .join("; ");
  }

  switch (status) {
    case 401:
      return "Invalid credentials or expired session. Please sign in again.";
    case 403:
      return "You do not have permission to access this resource.";
    case 404:
      return "The requested resource could not be found.";
    case 409:
      return "An account with this email address already exists.";
    case 413:
      return "File is too large. Maximum allowed upload size is 5 MB.";
    case 422:
      return "File validation failed. Check the file format and 5 MB size limit.";
    case 500:
      return "An unexpected server error occurred. Please try again shortly.";
    case 502:
      return "Document service is temporarily unable to reach cloud storage.";
    default:
      return `Request could not be completed (status ${status}).`;
  }
}

export async function apiRequest(
  path,
  { method = "GET", body = null, authHeader = null, signal = null } = {}
) {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = {
    Accept: "application/json",
  };

  if (authHeader) {
    headers.Authorization = authHeader;
  }
  if (body !== null) {
    headers["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      "Unable to reach DocIntel Cloud services. Check your network connection and try again.",
      { status: 0, code: "NETWORK_ERROR" }
    );
  }

  let payload = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message = sanitizeBackendMessage(response.status, payload?.detail);
    throw new ApiError(message, {
      status: response.status,
      detail: payload?.detail ?? null,
    });
  }

  return payload;
}

export async function checkApiHealth(signal = null) {
  return apiRequest("/health", { signal });
}
