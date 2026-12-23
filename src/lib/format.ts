const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB"];

/** Formats a byte count with locale-aware separators. */
export function formatBytes(bytes: number, locale: string): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";

  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }

  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(value);

  return `${formatted} ${BYTE_UNITS[unit]}`;
}

/** BCP 47 tag used for Intl date/number formatting. */
export function localeTag(language: string): string {
  return language === "en" ? "en-US" : "tr-TR";
}
