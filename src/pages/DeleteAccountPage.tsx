import { Link } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { SEOHead, createBreadcrumbSchema } from '@/components/seo/SEOHead';

/**
 * Public page on how to delete a Dishloopr account, without signing in. Google Play needs this
 * URL in the Data safety form; it must say how to delete and what is deleted or kept.
 * What it promises is done by supabase/functions/delete-account and prepare_account_deletion().
 */
export default function DeleteAccountPage() {
  return (
    <Layout>
      <SEOHead
        title="Account verwijderen | Dishloopr"
        description="Zo verwijder je je Dishloopr-account en je gegevens, in de app of op de website, en wat er wel en niet bewaard blijft."
        canonical="https://dishloopr.com/account-verwijderen"
        structuredData={createBreadcrumbSchema([
          { name: 'Home', url: 'https://dishloopr.com' },
          { name: 'Account verwijderen', url: 'https://dishloopr.com/account-verwijderen' },
        ])}
      />
      <div className="container py-16">
        <div className="max-w-3xl mx-auto space-y-8">
          <div>
            <h1 className="text-4xl font-bold mb-2">Je Dishloopr-account verwijderen</h1>
            <p className="text-muted-foreground">
              Dishloopr (app en website) is een dienst van Ayanne Investments B.V. Je kunt je account en de
              gegevens die erbij horen op elk moment zelf verwijderen. Dat gaat direct en kan niet ongedaan worden gemaakt.
            </p>
          </div>

          <section>
            <h2 className="text-2xl font-semibold mb-3">In de app</h2>
            <ol className="list-decimal list-inside text-muted-foreground space-y-1">
              <li>Open de Dishloopr-app en log in.</li>
              <li>Open het menu, tik op <strong className="text-foreground">Mijn profiel</strong> en dan op <strong className="text-foreground">Account instellingen</strong>.</li>
              <li>Tik onderaan op <strong className="text-foreground">Account verwijderen</strong>.</li>
              <li>Typ <span className="font-mono font-bold text-foreground">VERWIJDEREN</span> en tik op <strong className="text-foreground">Definitief verwijderen</strong>.</li>
            </ol>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">Op de website</h2>
            <ol className="list-decimal list-inside text-muted-foreground space-y-1">
              <li>Ga naar <Link to="/account" className="text-primary hover:underline">dishloopr.com/account</Link> en log in.</li>
              <li>Klik onderaan op <strong className="text-foreground">Account verwijderen</strong> en bevestig.</li>
            </ol>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">Kun je niet meer inloggen?</h2>
            <p className="text-muted-foreground">
              Mail naar <a href="mailto:info@dishloopr.com?subject=Account%20verwijderen" className="text-primary hover:underline">info@dishloopr.com</a> met
              als onderwerp &quot;Account verwijderen&quot;, vanaf het e-mailadres van je account. We verwijderen je account
              binnen 30 dagen en laten je weten wanneer het gedaan is.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">Wat we verwijderen</h2>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>Je inloggegevens (e-mailadres en wachtwoord) en je profiel</li>
              <li>Je reviews, favorieten, lijstjes, voorkeuren, badges en statistieken</li>
              <li>Je supportgesprekken en meldingen</li>
              <li>Als eigenaar: je claims en beheerrechten van restaurants. De restaurantpagina zelf blijft bestaan, want die bevat openbare bedrijfsinformatie.</li>
              <li>Abonnementen die je via Dishloopr betaalt, zeggen we direct op.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">Wat we bewaren</h2>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>Facturen en betaalgegevens: 7 jaar, omdat de wet dat verplicht. Ze zijn niet meer aan een account gekoppeld.</li>
              <li>Beveiligingslogs: maximaal 12 maanden.</li>
              <li>Back-ups: je gegevens verdwijnen daaruit binnen 30 dagen.</li>
              <li>Anonieme bezoekstatistieken, die niet naar jou te herleiden zijn.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">Abonnement via de App Store of Google Play</h2>
            <p className="text-muted-foreground">
              Heb je Owner Pro gekocht in de app, dan loopt de betaling via Apple of Google. Zeg dat abonnement zelf op in
              de abonnementen van je Apple ID of in Google Play onder Abonnementen. Verwijder je alleen je account, dan
              wordt het abonnement daar nog steeds verlengd.
            </p>
          </section>

          <p className="text-sm text-muted-foreground">
            Meer over hoe we met je gegevens omgaan lees je in ons <Link to="/privacy" className="text-primary hover:underline">privacybeleid</Link>.
          </p>
        </div>
      </div>
    </Layout>
  );
}
