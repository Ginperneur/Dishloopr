// For guests: what the paid places are and what they are not. Linked from every "Waarom zie ik dit?".
// Layout of the approved owner mockup (bron/app.jsx publicExtra, branch 'betaalde-plekken').
import { CheckCircle2 } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { PublicOwnerShell } from '@/components/eigenaar/PublicOwnerShell';
import { Box, Heading } from '@/components/eigenaar/ui';
import { BidNote, FoundingBlock, PaidLabelTag, ToLink } from '@/components/eigenaar/publiek/blokken';
import { PRICES, euroCents } from '@/lib/paidPricing';
import { sellsWebPackages } from '@/lib/native';

const TRUST = [
  'Een restaurant kan alleen betalen voor een pagina waar het echt op hoort: het gerecht staat op de eigen kaart, of de keuken zit in de kaart.',
  'Een sfeer zoals romantisch telt alleen als die niet gekocht is.',
  'Er komen pas betaalde plekken op een pagina als er minstens 10 restaurants op staan.',
  'Onder de betaalde plekken staat de gewone lijst, op volgorde van beoordeling. Betalen verandert die volgorde nooit.',
  'Claimen en je eigen pagina beheren is voor restaurants altijd gratis.',
];

export default function PaidPlacesPage() {
  return (
    <PublicOwnerShell>
      <SEOHead title="Betaalde plekken op Dishloopr" description="Zo werken Topplek, Uitgelicht en de Stadsspotlight, en waarom de rest van de lijst eerlijk op beoordeling blijft." />
      <div className="narrow wideInvite stack">
        <Heading title="Hoe herken je betaalde plekken?" sub="Betalen verandert de gewone volgorde niet." />
        <Box>
          <div className="pad stack">
            <PaidLabelTag href="#uitleg" />
            <h2 id="uitleg">Een aparte plek voor je gerecht</h2>
            <p>
              Er is één Topplek per pagina. Daaronder zijn maximaal drie plekken voor Uitgelicht. Een betaalde plek heeft altijd
              het label Betaald.
            </p>
            <p>
              De Topplek staat bovenaan een gerecht-, keuken- of romantisch-pagina, bovenaan bij zoeken, op de kaart en op de
              homepage van de stad. De drie plekken voor Uitgelicht wisselen elke dag van volgorde. De Stadsspotlight toont drie
              restaurants per stad per week op de homepage, met een eigen reden zoals een nieuw menu. Evenementen en de
              stadsnieuwsbrief zijn ook door restaurants geplaatst en staan zo vermeld.
            </p>
            <p>De prijs hangt af van de vraag naar een gerecht in een stad. Is een plek vol, dan kan een restaurant meebieden.</p>
            {sellsWebPackages() && <BidNote label="Minimumbod voor Uitgelicht" amount={'Vanaf ' + euroCents(PRICES.uitgelicht.from)} period="per maand" note="lijstprijs van de pagina · excl. btw" />}
            <h3>Wat je erop kunt vertrouwen</h3>
            <div className="checks">
              {TRUST.map(t => <div key={t}><CheckCircle2 />{t}</div>)}
            </div>
            <details>
              <summary>Is mijn bod een garantie?</summary>
              <p>Nee. Bekijk de uitkomst en de looptijd bij je plek. Een bod is geen bevestiging van een plaatsing.</p>
            </details>
            <details>
              <summary>Hoe houd ik mijn plek?</summary>
              <p>Controleer je looptijd en verlenging onder Zichtbaarheid. Bij een nieuwe biedronde hangt je positie van de uitkomst af.</p>
            </details>
            <FoundingBlock />
            <ToLink to="/voor-restaurants/pakketten">Vergelijk de pakketten</ToLink>
          </div>
        </Box>
      </div>
    </PublicOwnerShell>
  );
}
