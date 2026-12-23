/**
 * Client-side form validation helpers matching backend validation rules.
 */

export function isValidEmail(email) {
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(
    String(email || "").trim()
  );
}

export function isValidPhone(phone) {
  const cleaned = String(phone || "").replace(/[\s\-+]/g, "");
  const normalized =
    cleaned.startsWith("91") && cleaned.length === 12
      ? cleaned.slice(2)
      : cleaned;
  return /^[6-9]\d{9}$/.test(normalized);
}

export function isValidPinCode(pin) {
  return /^\d{6}$/.test(String(pin || "").trim());
}

export function isValidPastOrTodayDate(dateStr) {
  if (!dateStr) return false;
  const today = new Date().toISOString().split("T")[0];
  return dateStr <= today;
}
