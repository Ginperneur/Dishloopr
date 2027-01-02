import { Link } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { SEOHead, createBreadcrumbSchema } from '@/components/seo/SEOHead';
import { REVIEW_REASONS } from '@/lib/reviewReasons';

const URL = 'https://dishloopr.com/zo-werken-reviews';
const link = 'text-primary hover:underline';

export default function ReviewPolicyPage() {
  return (
    <Layout>
      <SEOHead
        title="Zo werken reviews | Dishloopr"
        description="Wie een review mag schrijven, wanneer we er een weghalen en wat een restaurant wel en niet kan doen."
        canonical={URL}
        structuredData={createBreadcrumbSchema([
          { name: 'Home', url: 'https://dishloopr.com' },
          { name: 'Zo werken reviews', url: URL },
        ])}
      />
      <div className="container py-16">
        <div className="mx-auto max-w-3xl space-y-8 text-muted-foreground [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-foreground [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">
          <div>
            <h1 className="mb-4 text-4xl font-bold text-foreground">Zo werken reviews</h1>
            <p className="text-lg">Goede en slechte ervaringen tellen bij ons even zwaar. Een restaurant kan een review niet verwijderen of laten weghalen omdat hij negatief is, ook niet met een betaald pakket.</p>
          </div>

          <section>
            <h2>Wie mag een review schrijven?</h2>
            <p>Iedereen met een Dishloopr-account. Eigenaren en teamleden kunnen hun eigen restaurant niet beoordelen. Word je later eigenaar of teamlid, dan halen we je eigen review over die zaak weg.</p>
          </section>

          <section>
            <h2>Hoe controleren we reviews?</h2>
            <ul>
              <li>Een automatische controle leest de tekst van elke review. Scheldpartijen, bedreigingen, persoonsgegevens en reclame worden geweigerd.</li>
              <li>Bij twijfel bekijkt een moderator de review voordat hij online komt.</li>
              <li>We vragen geen bewijs van je bezoek. We weten dus niet van elke review zeker dat de schrijver er heeft gegeten.</li>
              <li>Denk je dat een review niet echt is? Meld hem dan.</li>
            </ul>
          </section>

          <section>
            <h2>Wanneer halen we een review weg?</h2>
            <p>Alleen om een van deze redenen:</p>
            <ul>{Object.values(REVIEW_REASONS).map((r) => <li key={r}>{r}</li>)}</ul>
            <p className="mt-3">Een laag cijfer of een kritische tekst is geen reden.</p>
          </section>

          <section>
            <h2>Hoe meld je een review?</h2>
            <p>Klik bij de review op Melden en kies een reden. Dat kan een gast doen, en ook het restaurant zelf. De review blijft staan tot we hem hebben bekeken. Dat proberen we binnen 24 uur te doen en uiterlijk binnen 5 werkdagen. Een medewerker van Dishloopr neemt het besluit.</p>
            <p className="mt-3">Met een account, of als je je e-mailadres invult, krijg je ons besluit per e-mail. Halen we een review weg na een besluit, dan krijgt ook de schrijver bericht met de reden. Wie de review meldde, vertellen we niet.</p>
          </section>

          <section>
            <h2>Wat kan een restaurant doen?</h2>
            <ul>
              <li>Openbaar reageren op een review.</li>
              <li>Een review melden met een reden.</li>
              <li>Niet: een review verwijderen, verbergen of aanpassen.</li>
            </ul>
          </section>

          <section>
            <h2>Je eigen review verwijderen</h2>
            <p>Log in en open de pagina van het restaurant. Bij je eigen review staat Verwijderen. Je review, je sterren en je foto’s verdwijnen dan definitief.</p>
          </section>

          <section>
            <h2>Niet eens met een besluit?</h2>
            <p>Mail naar <a href="mailto:info@dishloopr.com" className={link}>info@dishloopr.com</a> en leg uit waarom. Dan kijken we er opnieuw naar. Lees ook onze <Link to="/terms" className={link}>voorwaarden</Link>.</p>
          </section>
        </div>
      </div>
    </Layout>
  );
}
