import { apiRequest } from "./client";

export async function shareDocument(
  documentId,
  { recipientEmail, permission, expiresAt },
  authHeader,
  signal = null
) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}/shares`, {
    method: "POST",
    authHeader,
    signal,
    body: {
      recipient_email: recipientEmail,
      permission,
      expires_at: expiresAt || null,
    },
  });
}

export async function listDocumentShares(documentId, authHeader, signal = null) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}/shares`, {
    method: "GET",
    authHeader,
    signal,
  });
}

export async function updateDocumentShare(
  documentId,
  recipientUserId,
  { permission, expiresAt, clearExpiry = false },
  authHeader,
  signal = null
) {
  return apiRequest(
    `/documents/${encodeURIComponent(documentId)}/shares/${encodeURIComponent(
      recipientUserId
    )}`,
    {
      method: "PATCH",
      authHeader,
      signal,
      body: {
        permission,
        expires_at: expiresAt,
        clear_expiry: clearExpiry,
      },
    }
  );
}

export async function revokeDocumentShare(
  documentId,
  recipientUserId,
  authHeader,
  signal = null
) {
  return apiRequest(
    `/documents/${encodeURIComponent(documentId)}/shares/${encodeURIComponent(
      recipientUserId
    )}`,
    {
      method: "DELETE",
      authHeader,
      signal,
    }
  );
}

export async function listSharedWithMe(authHeader, signal = null) {
  return apiRequest("/shares/with-me", {
    method: "GET",
    authHeader,
    signal,
  });
}

export async function listSharedByMe(authHeader, signal = null) {
  return apiRequest("/shares/by-me", {
    method: "GET",
    authHeader,
    signal,
  });
}
