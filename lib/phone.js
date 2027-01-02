function normalizeContact(phone = "") {
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length === 8) return `976${digits}`;
  return digits;
}
