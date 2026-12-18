export interface FunctionEntry {
  id: string
  g: string
  name: string
  from?: string
  note?: string
  terms?: readonly string[]
}

// The searchable collection is provided by the caller after checking permissions.
// A keyword can never expose a destination absent from that collection.
const synonyms: Record<string, string> = {
  today: 'werkvoorraad werklijst taken wachtrijen deadlines',
  claims: 'verificatie eigenaar aanvragen claimverzoeken bewijsstuk goedkeuren eigendom',
  'dish-approval': 'gerecht goedkeuren gerecht suggesties suggestie screening beoordelen',
  reviews: 'beoordelingen recensie modereren',
  contact: 'formulier bericht contact afhandelen vraag klacht',
  service: 'menu service leveren betaalde bestellingen',
  antwoord: 'antwoorden op campagnes outreach reacties opvolging',
  post: 'inbox postvak in campagne mail inbox antwoorden',
  historie: 'mail historie mailgeschiedenis verzonden berichten per restaurant',
  'manual-review': 'controleren handmatige controle',
  'manual-menu': 'menukaart upload pdf foto',
  'menu-scraper': 'scrapen menukaart inlezen',
  'missing-website':
    'website ontbreekt ontbrekende websites zonder website url domein toevoegen website aanvullen',
  geocode: 'locatie gps geocoderen coordinaten ontbreken',
  duplicates: 'dubbel duplicaten restaurants samenvoegen ontdubbelen',
  'link-health': 'kapotte links websites link controleren',
  'broken-images': 'afbeeldingen fouten kapotte fotos',
  'featured-slots': 'uitgelicht plekken tarieven prijzen featured slots sfeerprijzen',
  'package-orders':
    'topplek toplisting top listing uitgelicht owner pro menuservice orders bestellingen abonnement omzet',
  'reservation-detect': 'reserveren boekingslink reserveerlink reserveringslink',
  'reservation-outreach': 'reserveringslink mail',
  'bulk-actions': 'bulk wijzigen per stad',
  'bulk-import': 'csv upload importeren invoeren',
  'restaurant-mail': 'e mail versturen restaurants vrije mail',
  outreach: 'mailgolf golven e mail opvolging segmenten outreach eigenaren',
  'search-analytics': 'zoeklog zoeken zonder resultaat',
  'audit-trail': 'log geschiedenis beheeracties',
  settings: 'configuratie startdatum instellingen',
  roles: 'rechten beheerder permissies',
  'error-logs': 'foutmeldingen foutlog',
  'rate-limits': 'api limieten noodstop verbruik',
  'restaurant-dishes': 'signature dish bekend om',
  'ai-classify': 'labels tags keuken sfeer classificeren',
  'test-visits': 'getest door dishloopr testbezoeken',
  cuisines: 'keukens keukenpagina gerechten',
  spotlight: 'stadsspotlight boekingen per week',
}
export function normalizeTerm(value: string): string {
  return value
    .toLocaleLowerCase('nl-NL')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function searchFunctions(items: readonly FunctionEntry[], query: string) {
  const q = normalizeTerm(query)
  if (!q) return items.slice()
  const tokens = q.split(' ')
  return items
    .map((entry, index) => {
      const name = normalizeTerm(entry.name)
      const former = normalizeTerm(entry.from?.split('›').pop() || '')
      const id = normalizeTerm(entry.id)
      const keys = normalizeTerm([synonyms[entry.id], ...(entry.terms || [])].join(' '))
      const group = normalizeTerm(entry.g)
      const primary = [name, former, id, keys, group].join(' ')
      const all = [primary, normalizeTerm(entry.from || ''), normalizeTerm(entry.note || '')].join(' ')
      const has = (s: string) =>
        tokens.every((t) => s.includes(t)) || s.replace(/ /g, '').includes(q.replace(/ /g, ''))
      const score =
        name === q
          ? 0
          : former === q
          ? 1
          : id === q
          ? 2
          : name.startsWith(q)
          ? 3
          : has(name)
          ? 4
          : has(former)
          ? 5
          : has(keys)
          ? 6
          : group === q
          ? 7
          : has(primary)
          ? 8
          : has(all)
          ? 9
          : 10
      return { entry, score, index }
    })
    .filter((x) => x.score < 10)
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map((x) => x.entry)
}
