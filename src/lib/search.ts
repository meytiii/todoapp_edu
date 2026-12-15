// Persian is often typed with an Arabic keyboard: ي ك ة reach the query while the stored
// text uses ی ک ه, so a plain `contains` misses the row the user is looking for.
// shortcut: the query is normalized, the stored text is not. Text saved with Arabic
// letters, and ZWNJ or spacing differences, still miss. Upgrade to a normalized shadow
// column if users keep reporting it.
export function normalizePersian(value: string) {
  return value
    .replace(/[يىئ]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ً-ٰٟ]/g, "");
}
