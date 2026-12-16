const LANGUAGES: Record<string, string> = { en: 'English', fr: 'French' };

/** Returns the readable name of a language code, or the code itself when unknown. */
export function languageName(code: string): string {
  return LANGUAGES[code] ?? code.toUpperCase();
}

/** Joins language codes into readable names: "English, French". */
export function languageList(codes: string[]): string {
  return codes.map(languageName).join(', ');
}

/** Formats a delay in minutes after the first publisher: "first", "+45 min", "+2 h 05". */
export function formatDelay(minutes: number): string {
  if (minutes <= 0) {
    return 'first';
  }
  if (minutes < 60) {
    return `+${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `+${hours} h ${rest.toString().padStart(2, '0')}`;
}

/** Formats how long ago a date was, relative to `now`: "just now", "12 min ago", "3 h ago", "2 days ago". */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.round((now.getTime() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) {
    return 'just now';
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 48) {
    return `${hours} h ago`;
  }
  return `${Math.round(hours / 24)} days ago`;
}
