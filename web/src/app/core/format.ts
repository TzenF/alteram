const LANGUAGES: Record<string, string> = { en: 'English', fr: 'French' };

/** Returns the readable name of a language code, or the code itself when unknown. */
export function languageName(code: string): string {
  return LANGUAGES[code] ?? code.toUpperCase();
}

/** Formats a delay in minutes after the earliest article: "+45 min", "+2 h 05", or nothing without delay. */
export function formatDelay(minutes: number): string {
  if (minutes <= 0) {
    return '';
  }
  if (minutes < 60) {
    return `+${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `+${hours} h ${rest.toString().padStart(2, '0')}`;
}

/** Formats how long ago a date was, relative to `now`: "just now", "12 min ago", "3 h ago", "2 days ago". */
export function timeAgo(iso: string, now: Date): string {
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

/** Formats a share between 0 and 1 as a whole percentage: "19 %", or "< 1 %" for a small non-zero share. */
export function percent(share: number): string {
  if (share > 0 && share < 0.005) {
    return '< 1 %';
  }
  return `${Math.round(share * 100)} %`;
}

/** Turns a media type code into words: "public_broadcaster" becomes "public broadcaster". */
export function mediaTypeName(code: string): string {
  return code.replaceAll('_', ' ');
}

const countryNames = new Intl.DisplayNames(['en'], { type: 'region', style: 'short' });

/** Returns a country's short name: "France", "UK", "US". */
export function countryName(code: string): string {
  return countryNames.of(code) ?? code;
}

/** Returns a country's name as it reads inside a sentence: "France", "the UK". */
export function countryInSentence(code: string): string {
  return ['AE', 'CZ', 'GB', 'NL', 'PH', 'US'].includes(code)
    ? `the ${countryName(code)}`
    : countryName(code);
}

/** Formats a gap between two shares in whole points, with its sign: "+19", "−8", "0". */
export function signedPoints(gap: number): string {
  const points = Math.round(gap * 100);
  if (points === 0) {
    return '0';
  }
  return points > 0 ? `+${points}` : `−${-points}`;
}
