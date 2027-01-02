/** Price typed by an owner ("12,50", "€ 12.50"). Empty or 0 is null (no price shown), anything unreadable is undefined. */
export function parsePriceInput(raw: string): number | null | undefined {
  const s = raw.replace('€', '').trim().replace(',', '.');
  if (!s) return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return undefined;
  return Number(s) || null;
}

export const priceInputValue = (price: number | null | undefined) =>
  price && Number(price) > 0 ? Number(price).toFixed(2).replace('.', ',') : '';
