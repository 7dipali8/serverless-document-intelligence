import { apiRequest } from "./client";

export async function listDocuments(authHeader, signal = null) {
  return apiRequest("/documents", {
    method: "GET",
    authHeader,
    signal,
  });
}

export async function getDocumentById(documentId, authHeader, signal = null) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}`, {
    method: "GET",
    authHeader,
    signal,
  });
}
