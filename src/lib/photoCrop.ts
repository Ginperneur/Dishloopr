// The page header shows photos at 16:9 (phone) to 21:9 (desktop) and the cards at 8:5, so an upright
// photo loses most of its height. Owners pick the visible part themselves before it is uploaded.
const HEADER = 16 / 9;

/** Square and upright photos need a choice; 4:3 and wider only lose a narrow edge. */
export const needsCrop = (width: number, height: number) => width / height < 1.2;

/** The 16:9 part of an upright photo; position 0 is the top, 100 the bottom. */
export function cropRect(width: number, height: number, position: number) {
  const h = Math.min(height, Math.round(width / HEADER));
  return { x: 0, y: Math.round((height - h) * (position / 100)), width, height: h };
}

/** What is wrong with a stored photo, or null. Under 1000 pixels wide the header has to enlarge it. */
export function photoWarning(width: number, height: number): string | null {
  if (width < 1000 && !needsCrop(width, height)) return 'Te klein, wordt onscherp';
  if (width < 600) return 'Te smal, wordt onscherp';
  if (needsCrop(width, height)) return 'Staand, wordt bijgesneden';
  return null;
}
