import { useState } from "react";
import Button from "./Button";
import StatusBadge from "./StatusBadge";
import { formatDateTime } from "../utils/formatters";

/**
 * Reusable modal displaying generated parent invitation code, link, and OTP.
 */
export default function InvitationModal({
  invitation,
  linkStatus = "Pending",
  onClose,
  primaryActionLabel = "Done",
  onPrimaryAction,
}) {
  const [copiedField, setCopiedField] = useState("");

  if (!invitation) return null;

  const copyValue = (key, value) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(""), 1800);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: "540px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "8px",
          }}
        >
          <h3 className="modal-title" style={{ marginBottom: 0 }}>
            Parent Invitation Generated
          </h3>
          <StatusBadge status={linkStatus} />
        </div>

        <p style={{ fontSize: "13.5px", color: "var(--slate)", marginBottom: "12px" }}>
          Share these time-limited verification details with the parent of{" "}
          <strong>{invitation.child_name}</strong> ({invitation.child_code}) so
          they can verify their identity and link their account.
        </p>

        <div className="invite-box">
          <div className="invite-row">
            <div>
              <div style={{ fontSize: "11.5px", color: "var(--text-muted)", fontWeight: 600 }}>
                INVITATION CODE
              </div>
              <span className="invite-code-pill">{invitation.invitation_code}</span>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => copyValue("code", invitation.invitation_code)}
            >
              {copiedField === "code" ? "Copied!" : "Copy Code"}
            </Button>
          </div>

          {invitation.dev_otp && (
            <div className="invite-row">
              <div>
                <div style={{ fontSize: "11.5px", color: "var(--text-muted)", fontWeight: 600 }}>
                  VERIFICATION OTP (6-DIGIT)
                </div>
                <span className="invite-code-pill" style={{ color: "var(--accent)", borderColor: "#FED7C3", backgroundColor: "var(--accent-light)" }}>
                  {invitation.dev_otp}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyValue("otp", invitation.dev_otp)}
              >
                {copiedField === "otp" ? "Copied!" : "Copy OTP"}
              </Button>
            </div>
          )}

          <div className="invite-row" style={{ alignItems: "flex-end" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "11.5px", color: "var(--text-muted)", fontWeight: 600 }}>
                INVITATION LINK
              </div>
              <div
                style={{
                  fontSize: "12px",
                  color: "var(--slate-dark)",
                  wordBreak: "break-all",
                  backgroundColor: "var(--white)",
                  padding: "6px 8px",
                  borderRadius: "6px",
                  border: "1px solid var(--border)",
                  marginTop: "3px",
                }}
              >
                {invitation.invitation_link}
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => copyValue("link", invitation.invitation_link)}
            >
              {copiedField === "link" ? "Copied!" : "Copy Link"}
            </Button>
          </div>

          <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
            Expires: <strong>{formatDateTime(invitation.expires_at)}</strong> &bull;{" "}
            {invitation.delivery_note}
          </div>
        </div>

        <div className="btn-row" style={{ justifyContent: "flex-end" }}>
          {onPrimaryAction ? (
            <>
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              <Button variant="primary" onClick={onPrimaryAction}>
                {primaryActionLabel}
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={onClose}>
              {primaryActionLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
