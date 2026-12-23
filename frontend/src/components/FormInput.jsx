import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "./Icons";

/**
 * Reusable FormInput component with label, password visibility toggle, validation error, and required indicator.
 */
export default function FormInput({
  label,
  name,
  type = "text",
  value,
  onChange,
  placeholder = "",
  required = false,
  error = "",
  disabled = false,
  min,
  max,
  step,
  as = "input",
  options = [],
  rows = 3,
  showPasswordToggle = true,
}) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = as === "input" && type === "password" && showPasswordToggle;
  const effectiveType = isPassword ? (passwordVisible ? "text" : "password") : type;

  return (
    <div className="form-group">
      {label && (
        <label className="form-label" htmlFor={name}>
          {label}
          {required && <span className="required">*</span>}
        </label>
      )}

      {as === "select" ? (
        <select
          id={name}
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          disabled={disabled}
          className="form-control"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : as === "textarea" ? (
        <textarea
          id={name}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          rows={rows}
          className="form-control"
        />
      ) : isPassword ? (
        <div className="input-with-toggle">
          <input
            id={name}
            name={name}
            type={effectiveType}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            min={min}
            max={max}
            step={step}
            className="form-control"
          />
          <button
            type="button"
            className="password-toggle-btn"
            onClick={() => setPasswordVisible((prev) => !prev)}
            aria-label={passwordVisible ? "Hide password" : "Show password"}
            title={passwordVisible ? "Hide password" : "Show password"}
          >
            {passwordVisible ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
          </button>
        </div>
      ) : (
        <input
          id={name}
          name={name}
          type={effectiveType}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          min={min}
          max={max}
          step={step}
          className="form-control"
        />
      )}

      {error && <span className="form-error">{error}</span>}
    </div>
  );
}
