import { BLUEPRINT_RU } from './blueprint-ru';

export type BlueprintLocale = 'ro' | 'ru';

/**
 * Blueprint content (stage names, rule descriptions, field labels) is authored in
 * Romanian and stored that way, including on estimate lines already in the database.
 * This resolves it for display; unknown strings fall back to the original text.
 */
export function translateBlueprintText(text: string, locale: BlueprintLocale): string {
  if (locale === 'ro') return text;
  return BLUEPRINT_RU[text.trim()] ?? text;
}

/**
 * Estimate lines are stored as `[Stage name] Rule description` in quotes, and as a
 * bare description on the line itself. Handles both shapes.
 */
export function translateBlueprintLine(text: string, locale: BlueprintLocale): string {
  if (locale === 'ro') return text;
  const bracketed = /^\[([^\]]+)\]\s*(.+)$/.exec(text);
  if (bracketed) {
    return `[${translateBlueprintText(bracketed[1], locale)}] ${translateBlueprintText(bracketed[2], locale)}`;
  }
  return translateBlueprintText(text, locale);
}
