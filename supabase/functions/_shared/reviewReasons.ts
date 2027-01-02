/** The only grounds to remove a review, also checked in the database. Same list as src/lib/reviewReasons.ts. */
export const REVIEW_REASONS = {
  nep: 'Nepreview of geen echt bezoek',
  beledigend: 'Belediging, bedreiging of haat',
  privacy: 'Persoonsgegevens van iemand',
  verkeerd_restaurant: 'Gaat over een ander restaurant',
  belangenconflict: 'Geschreven door de zaak zelf of een concurrent',
  onrechtmatig: 'Andere onrechtmatige inhoud',
} as const
