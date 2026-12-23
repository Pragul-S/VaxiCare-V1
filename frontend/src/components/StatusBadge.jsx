/**
 * Status pill badge for vaccination and appointment statuses.
 */
export default function StatusBadge({ status }) {
  const normalized = String(status || "").toLowerCase().replace(/\s+/g, "-");
  return <span className={`badge badge-${normalized}`}>{status}</span>;
}
