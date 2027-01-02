export function normalizeContact(contact) {
  const digits = String(contact || "").replace(/\D/g, "").slice(0, 32);
  if (digits.length === 8) return `976${digits}`;
  return digits;
}
