/**
 * Reusable Button component supporting primary, accent, slate/teal, success, danger, and outline variants.
 */
export default function Button({
  children,
  variant = "primary",
  size = "md",
  type = "button",
  disabled = false,
  onClick,
  className = "",
}) {
  const sizeClass = size === "sm" ? "btn-sm" : "";
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`btn btn-${variant} ${sizeClass} ${className}`.trim()}
    >
      {children}
    </button>
  );
}
