import { toast } from 'sonner';

/** Synonyms the database refused (loose ingredients and categories are stripped on save). */
export function strippedSynonyms(sent: string[] = [], saved: string[] | null = []): string[] {
  const kept = new Set((saved ?? []).map(s => s.toLowerCase()));
  return sent.filter(s => !kept.has(s.toLowerCase()));
}

export function warnStrippedSynonyms(sent: string[] = [], saved: string[] | null = []) {
  const gone = strippedSynonyms(sent, saved);
  if (gone.length) {
    toast.warning(`Niet opgeslagen als synoniem: ${gone.join(', ')}. Losse ingrediënten en categorieën tellen niet als synoniem.`);
  }
}
