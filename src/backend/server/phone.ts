/** Returns the number as +91XXXXXXXXXX, or null when it is not an Indian mobile number. */
export function normalizeIndianPhone(phone: string) {
  const digits = phone.replace(/\D/g, '');
  const national = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(national) ? `+91${national}` : null;
}
