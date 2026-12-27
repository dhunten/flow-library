/** "sign-up" -> "Sign up" */
export function label(value: string): string {
  if (value === 'ios') return 'iOS';
  return value.charAt(0).toUpperCase() + value.slice(1).replaceAll('-', ' ');
}

const dateFormat = new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', timeZone: 'UTC' });

/** "2026-10-14" -> "Oct 2026" */
export const monthLabel = (date: string) => dateFormat.format(new Date(`${date}T00:00:00Z`));

export const screenCountLabel = (count: number) => `${count} screen${count === 1 ? '' : 's'}`;
