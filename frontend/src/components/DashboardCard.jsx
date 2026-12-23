/**
 * Summary metric card used across Staff, Parent, and Admin dashboards.
 */
export default function DashboardCard({
  label,
  value,
  subtitle = "",
  tone = "blue",
  icon = null,
}) {
  return (
    <div className={`stat-card ${tone}`}>
      <div className="stat-card-body">
        <div className="stat-card-label">{label}</div>
        <div className="stat-card-value">{value}</div>
        {subtitle && <div className="stat-card-sub">{subtitle}</div>}
      </div>
      {icon && <div className="stat-card-icon">{icon}</div>}
    </div>
  );
}
