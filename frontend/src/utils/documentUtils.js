export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const API_DOCUMENTS_LIMIT = 50;

export const ALLOWED_TYPES = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".txt": "text/plain",
};

export const SUPPORTED_FORMATS_META = [
  { ext: ".pdf", label: "PDF", method: "PYPDF", ocr: false, notes: "Text-based PDF documents" },
  { ext: ".docx", label: "Word (DOCX)", method: "PYTHON_DOCX", ocr: false, notes: "Paragraphs & tables" },
  { ext: ".xlsx", label: "Excel (XLSX)", method: "OPENPYXL", ocr: false, notes: "Workbook sheets & cells" },
  { ext: ".txt", label: "Plain Text", method: "UTF8", ocr: false, notes: "UTF-8 encoded text" },
  {
    ext: ".png",
    label: "PNG Image",
    method: "TEXTRACT",
    ocr: true,
    notes: "Accepted for upload; optical text recognition activation is pending",
  },
  {
    ext: ".jpg / .jpeg",
    label: "JPEG Image",
    method: "TEXTRACT",
    ocr: true,
    notes: "Accepted for upload; optical text recognition activation is pending",
  },
];

export const BACKEND_STATUSES = [
  "RECEIVED",
  "EXTRACTED",
  "NO_TEXT_FOUND",
  "REJECTED",
];

export function extractFilename(doc) {
  if (!doc) return "Untitled document";
  if (doc.filename) return doc.filename;
  const key = doc.object_key || "";
  const base = key.split("/").pop() || key || doc.document_id || "Untitled";
  return base.replace(/^[a-f0-9]{32}_/i, "");
}

export function extractExtension(docOrName) {
  const name =
    typeof docOrName === "string" ? docOrName : extractFilename(docOrName);
  const idx = name.lastIndexOf(".");
  if (idx === -1) return "";
  return name.slice(idx).toLowerCase();
}

export function formatBytes(bytes) {
  if (bytes === undefined || bytes === null || Number.isNaN(Number(bytes))) {
    return "—";
  }
  const value = Number(bytes);
  if (value === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(
    Math.floor(Math.log(value) / Math.log(1024)),
    units.length - 1
  );
  const scaled = value / Math.pow(1024, i);
  return `${scaled.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

export function formatTimestamp(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export function formatShortDate(isoString) {
  if (!isoString) return "Unknown";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "2-digit",
  }).format(date);
}

export function getStatusVariant(status) {
  switch (status) {
    case "EXTRACTED":
    case "COMPLETED":
      return "success";
    case "NO_TEXT_FOUND":
    case "PROCESSING":
      return "info";
    case "RECEIVED":
      return "warning";
    case "REJECTED":
    case "FAILED":
      return "danger";
    default:
      return "neutral";
  }
}

export function isProcessedStatus(status) {
  return (
    status === "EXTRACTED" ||
    status === "NO_TEXT_FOUND" ||
    status === "COMPLETED"
  );
}

export function isActiveStatus(status) {
  return status === "RECEIVED" || status === "PROCESSING";
}

export function isValidDocumentId(value) {
  return typeof value === "string" && /^[a-fA-F0-9]{64}$/.test(value.trim());
}

export function validateFileForUpload(file) {
  if (!file) {
    return { valid: false, error: "Please select a document to upload." };
  }

  if (file.name.length > 180) {
    return {
      valid: false,
      error: "Filename exceeds the 180-character maximum limit.",
    };
  }

  const ext = extractExtension(file.name);
  if (!ext || !ALLOWED_TYPES[ext]) {
    return {
      valid: false,
      error: `Unsupported file extension "${ext || "none"}". Allowed formats: PDF, DOCX, XLSX, TXT, PNG, JPG, JPEG.`,
    };
  }

  if (file.size <= 0) {
    return { valid: false, error: "Empty files (0 bytes) cannot be uploaded." };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size (${formatBytes(file.size)}) exceeds the 5 MB maximum upload limit.`,
    };
  }

  const expectedType = ALLOWED_TYPES[ext];
  if (file.type && file.type !== expectedType) {
    return {
      valid: false,
      error: `File content type "${file.type}" does not match expected format for ${ext}.`,
    };
  }

  return {
    valid: true,
    extension: ext,
    contentType: expectedType,
  };
}
