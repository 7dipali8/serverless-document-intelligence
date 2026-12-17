import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileWarning,
  XCircle,
} from "lucide-react";
import { getStatusVariant } from "../../utils/documentUtils";

export function DocumentStatusBadge({ status }) {
  const label = status || "UNKNOWN";
  const variant = getStatusVariant(label);

  let Icon = Clock;
  if (label === "EXTRACTED" || label === "COMPLETED") {
    Icon = CheckCircle2;
  } else if (label === "NO_TEXT_FOUND") {
    Icon = FileWarning;
  } else if (label === "REJECTED" || label === "FAILED") {
    Icon = XCircle;
  } else if (label === "RECEIVED" || label === "PROCESSING") {
    Icon = Clock;
  } else {
    Icon = AlertCircle;
  }

  return (
    <span className={`badge badge-${variant}`}>
      <Icon size={12} />
      <span>{label}</span>
    </span>
  );
}
