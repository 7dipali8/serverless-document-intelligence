import { SearchInput } from "../common/SearchInput";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "RECEIVED", label: "RECEIVED" },
  { value: "EXTRACTED", label: "EXTRACTED" },
  { value: "NO_TEXT_FOUND", label: "NO_TEXT_FOUND" },
  { value: "REJECTED", label: "REJECTED" },
  { value: "PROCESSING", label: "PROCESSING" },
  { value: "FAILED", label: "FAILED" },
];

const TYPE_OPTIONS = [
  { value: "ALL", label: "All formats" },
  { value: ".pdf", label: "PDF (.pdf)" },
  { value: ".docx", label: "Word (.docx)" },
  { value: ".xlsx", label: "Excel (.xlsx)" },
  { value: ".txt", label: "Text (.txt)" },
  { value: ".png", label: "PNG (.png)" },
  { value: ".jpg", label: "JPG (.jpg)" },
  { value: ".jpeg", label: "JPEG (.jpeg)" },
];

export function DocumentFilters({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  typeFilter,
  onTypeFilterChange,
}) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(220px, 1.8fr) minmax(160px, 1fr) minmax(160px, 1fr)",
        gap: 12,
      }}
    >
      <SearchInput
        value={search}
        onChange={onSearchChange}
        placeholder="Filter by filename or object key..."
        ariaLabel="Filter documents by filename"
      />

      <select
        className="select"
        value={statusFilter}
        onChange={(e) => onStatusFilterChange(e.target.value)}
        aria-label="Filter by processing status"
      >
        {STATUS_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <select
        className="select"
        value={typeFilter}
        onChange={(e) => onTypeFilterChange(e.target.value)}
        aria-label="Filter by file extension"
      >
        {TYPE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
