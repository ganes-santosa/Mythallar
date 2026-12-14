/**
 * How many magic items a character can be attuned to: 3, or more for Artificers
 * (Magic Item Adept 4 at level 10, Magic Item Savant 5 at 14, Magic Item Master 6 at 18).
 */
export function getAutoAttunementMax(classes = []) {
  const artificerLevel = (Array.isArray(classes) ? classes : [])
    .filter((c) => String(c?.className || '').trim().toLowerCase() === 'artificer')
    .reduce((total, c) => total + (Number(c.level) || 0), 0);
  if (artificerLevel >= 18) return 6;
  if (artificerLevel >= 14) return 5;
  if (artificerLevel >= 10) return 4;
  return 3;
}

export const DEFAULT_ATTUNEMENT_MAX = 3;

/** Whether the sheet's max was set by hand. Every sheet is saved with 3, so 3 means "follow the rules". */
export function hasCustomAttunementMax(sheet = {}) {
  const own = sheet?.maxAttunement;
  return typeof own === 'number' && own >= 0 && own !== DEFAULT_ATTUNEMENT_MAX;
}

/** The max after the sheet's hand-set value (`sheet.maxAttunement`), which wins. */
export function getAttunementMax(sheet = {}, classes = []) {
  return hasCustomAttunementMax(sheet) ? sheet.maxAttunement : getAutoAttunementMax(classes);
}
