const COMMON_PASSWORDS = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "00000000",
  "11111111",
  "87654321",
  "password",
  "qwertyui",
  "admin123",
  "1234qwer",
]);

/** Validates user-chosen passwords against ASVS 5.0 6.2.1 / 6.2.4 basics. */
export function validateNewPassword(password: string, personnelCode?: string): string | null {
  if (password.length < 8) {
    return "رمز عبور جدید باید حداقل ۸ کاراکتر باشد.";
  }
  if (password.length > 128) {
    return "رمز عبور نباید بیش از ۱۲۸ کاراکتر باشد.";
  }
  const normalized = password.trim().toLowerCase();
  if (COMMON_PASSWORDS.has(normalized)) {
    return "این رمز عبور بسیار ساده و متداول است. رمز قوی تری انتخاب کنید.";
  }
  if (personnelCode && normalized === personnelCode.trim().toLowerCase()) {
    return "رمز عبور نباید با کد پرسنلی یکسان باشد.";
  }
  return null;
}
