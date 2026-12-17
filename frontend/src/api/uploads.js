import { ApiError, apiRequest } from "./client";

export async function requestPresignedUpload(
  { filename, contentType, fileSize },
  authHeader,
  signal = null
) {
  return apiRequest("/uploads/presign", {
    method: "POST",
    authHeader,
    signal,
    body: {
      filename,
      content_type: contentType,
      file_size: fileSize,
    },
  });
}

export function uploadFileToS3({
  uploadUrl,
  file,
  contentType,
  onProgress,
  signal,
}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader("Content-Type", contentType);

    const onAbort = () => {
      xhr.abort();
      reject(new DOMException("Upload cancelled.", "AbortError"));
    };

    if (signal) {
      if (signal.aborted) {
        reject(new DOMException("Upload cancelled.", "AbortError"));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === "function") {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress({
          percent,
          loaded: event.loaded,
          total: event.total,
        });
      }
    };

    xhr.onload = () => {
      if (signal) signal.removeEventListener("abort", onAbort);

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({
          status: xhr.status,
          etag: xhr.getResponseHeader("ETag")?.replace(/"/g, "") || null,
        });
        return;
      }

      const bodyText = xhr.responseText || "";
      if (xhr.status === 403 && /expired/i.test(bodyText)) {
        reject(
          new ApiError(
            "Your upload session expired before completion. Please try uploading again.",
            { status: 403, code: "PRESIGN_EXPIRED" }
          )
        );
        return;
      }

      reject(
        new ApiError(
          `Cloud storage rejected the upload (status ${xhr.status}).`,
          { status: xhr.status, code: "STORAGE_UPLOAD_FAILED" }
        )
      );
    };

    xhr.onerror = () => {
      if (signal) signal.removeEventListener("abort", onAbort);
      reject(
        new ApiError(
          "File transfer to cloud storage was blocked or interrupted. Check your browser network settings and try again.",
          { status: 0, code: "STORAGE_TRANSFER_BLOCKED" }
        )
      );
    };

    xhr.send(file);
  });
}
