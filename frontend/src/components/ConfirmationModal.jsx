import Button from "./Button";

/**
 * Reusable ConfirmationModal for delete, cancel, or destructive actions.
 */
export default function ConfirmationModal({
  isOpen,
  title,
  message,
  confirmText = "Confirm",
  confirmVariant = "danger",
  onConfirm,
  onCancel,
  loading = false,
}) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <h3 className="modal-title">{title}</h3>
        <p style={{ color: "#475569", marginBottom: "20px", fontSize: "14px" }}>
          {message}
        </p>
        <div className="btn-row" style={{ justifyContent: "flex-end" }}>
          <Button variant="outline" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} disabled={loading}>
            {loading ? "Please wait..." : confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
}
