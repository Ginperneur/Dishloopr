// Explains paid places, demand prices, bids and the quarterly auction to restaurant owners.
// Layout of the approved owner mockup (bron/app.jsx publicExtra, branch 'bieden'); the full existing
// explanation follows in the same box style.
import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { PublicOwnerShell } from '@/components/eigenaar/PublicOwnerShell';
import { Box, Heading, Lines, Tag } from '@/components/eigenaar/ui';
import { BidNote, FoundingBlock, PaidLabelTag, ToLink } from '@/components/eigenaar/publiek/blokken';
import { auctionOutcome, formatEuroCents } from '@/lib/promoSlots';
import { PRICES, euroCents } from '@/lib/paidPricing';

/** Base list price of one Vraag doorsturen place (dish × city); busy markets are priced up by promo_market_status. */
const ROUTING_BASE_CENTS = 1500;
const SLOTS = 3;

const EXAMPLE = [
  { name: 'Restaurant A', cents: 4000 },
  { name: 'Restaurant B', cents: 3000 },
  { name: 'Restaurant C', cents: 2500 },
  { name: 'Restaurant D', cents: 2000 },
];

const KINDS: [string, number, string][] = [
  ['Topplek', PRICES.topplek.from, 'Eén per pagina: de grote kaart bovenaan een gerecht-, keuken- of sfeerpagina in je stad, ook als eerste bij zoeken, op de kaart en op de homepage van je stad.'],
  ['Uitgelicht', PRICES.uitgelicht.from, 'Drie per pagina, direct onder de Topplek, bijvoorbeeld bij pizza in Utrecht. Ook bij zoeken, op de kaart en met een badge.'],
  ['Vraag doorsturen', ROUTING_BASE_CENTS, 'Is een ander restaurant met hetzelfde gerecht gesloten of vol, dan sturen we de gast naar jou door. Per gerecht per stad zijn er 3 plekken. De prijs geldt per gerecht.'],
];

const STEPS: [string, string[]][] = [
  ['Is er een plek vrij? Dan koop je hem direct', ['Je betaalt de lijstprijs per maand en je staat meteen live. Maandelijks opzegbaar.']],
  ['Alles bezet? Dan bied je', ['Je vult het bedrag in dat je maximaal per maand wilt betalen, minimaal de lijstprijs. Je komt daarmee op de wachtlijst. Bieden kost niets: je betaalt pas als je een plek krijgt.']],
  ['Komt er een plek vrij, dan gaat die naar het hoogste bod', ['Je krijgt een melding en hebt 7 dagen om af te ronden. Doe je dat niet, dan gaat de plek naar het volgende bod.']],
  ['Elk kwartaal is er een veiling', [
    'Op 1 januari, 1 april, 1 juli en 1 oktober bekijken we elke combinatie waar biedingen op staan. Wie een plek heeft, doet mee met de lijstprijs, of met een eigen hoger bod. De hoogste bieders houden of krijgen een plek.',
    'Je krijgt 14 dagen en 3 dagen van tevoren een mail als je plek in de veiling gaat of als je bod meedoet. Na de veiling hoor je per mail of je gewonnen hebt, overboden bent of een nieuwe prijs betaalt.',
  ]],
];

const KEEP = [
  'Niemand biedt? Dan loopt je plek gewoon door. Wel kan de lijstprijs elk kwartaal meebewegen met de vraag; dat zie je vooraf in je dashboard en op je factuur.',
  'Wil je je plek zeker houden? Bied zelf hoger dan de lijstprijs. Je betaalt alleen meer als anderen ook hoger bieden.',
  'Ben je overboden? Dan houd je je plek tot het eind van de maand waarvoor je al betaald hebt. Je krijgt een melding en kunt direct opnieuw bieden.',
  'Wil je stoppen? Zeg op wanneer je wilt via je dashboard; je plek loopt dan af aan het eind van je betaalde maand.',
];

const FAQ: [string, string][] = [
  ['Betaal ik ooit meer dan mijn bod?', 'Nee. Je bod is je maximum. Meestal betaal je minder: het hoogste bod dat net niet won, of de lijstprijs.'],
  ['Kost bieden geld?', 'Nee. Je betaalt pas als je een plek krijgt en je afrekent. Je kunt een bod altijd aanpassen of intrekken.'],
  ['Waarom zijn er maar 4 plekken per pagina?', 'Zodat elke plek echt opvalt en gasten de pagina blijven vertrouwen. Daarom zijn er ook pas betaalde plekken vanaf 10 restaurants op een pagina. Bij onbeperkt veel plekken zou elke betaler minder gasten krijgen.'],
  ['Kan ik voor elke stad kiezen bij Vraag doorsturen?', 'Ja. Je kiest een stad en een gerecht van je eigen menu. Elk gerecht in elke stad is een aparte plek met een eigen prijs. Biefstuk en sushi in Den Haag zijn dus twee plekken.'],
  ['Wat ziet de gast?', 'De gast ziet je restaurant bovenaan met het label Topplek of Uitgelicht en Betaald, en een link die uitlegt wat dat betekent. Zijn er geen betalende restaurants, dan tonen we gewoon de best passende restaurants.'],
  ['Zijn de prijzen inclusief btw?', 'Nee, alle prijzen zijn exclusief 21% btw. Bij het afrekenen zie je het totaalbedrag, en de btw staat apart op je factuur. Ook biedingen zijn exclusief btw.'],
];

export default function PlacesExplainedPage() {
  const example = auctionOutcome(EXAMPLE, SLOTS, ROUTING_BASE_CENTS);
  const [bids, setBids] = useState(['40', '30', '25', '20']);
  const own = useMemo(() => auctionOutcome(
    bids.map((b, i) => ({ name: `Bod ${i + 1}`, cents: Math.round(Number(b.replace(',', '.')) * 100) }))
      .filter(b => Number.isFinite(b.cents) && b.cents >= ROUTING_BASE_CENTS),
    SLOTS, ROUTING_BASE_CENTS), [bids]);
  const base = euroCents(ROUTING_BASE_CENTS);
  const outcome = (own.winners.length === 0
    ? `Vul biedingen in van minimaal ${base}.`
    : `${own.winners.map(w => w.name).join(', ')} ${own.winners.length === 1 ? 'krijgt' : 'krijgen'} een plek en ${own.winners.length === 1 ? 'betaalt' : 'betalen'} ${formatEuroCents(own.priceCents)} per maand.`)
    + (own.losers.length > 0 ? ` ${own.losers.map(l => l.name).join(', ')} ${own.losers.length === 1 ? 'blijft' : 'blijven'} op de wachtlijst.` : '');

  return (
    <PublicOwnerShell>
      <SEOHead
        title="Zo werken plekken, prijzen en bieden | Dishloopr voor restaurants"
        description="Uitleg voor restaurants: hoe Uitgelicht en Vraag doorsturen werken, hoe de prijs ontstaat, hoe bieden werkt en wat de veiling per kwartaal betekent."
      />
      <div className="narrow wideInvite stack">
        <Heading title="Plekken en bieden" sub="Betalen verandert de gewone volgorde niet." />
        <Box>
          <div className="pad stack">
            <PaidLabelTag />
            <h2>Een aparte plek voor je gerecht</h2>
            <p>
              Er is één Topplek per pagina. Daaronder zijn maximaal drie plekken voor Uitgelicht. Een betaalde plek heeft altijd
              het label Betaald.
            </p>
            <p>
              De prijs hangt af van de vraag naar een gerecht in een stad. Is een plek vrij, dan koop je hem direct. Is alles
              bezet, dan kun je meebieden.
            </p>
            <BidNote label="Minimumbod in het rekenvoorbeeld" amount={base} period="per maand" note="voorbeeld · excl. btw" />
            <details>
              <summary>Is mijn bod een garantie?</summary>
              <p>Nee. Bekijk de uitkomst en de looptijd bij je plek. Een bod is geen bevestiging van een plaatsing.</p>
            </details>
            <details>
              <summary>Hoe houd ik mijn plek?</summary>
              <p>Controleer je looptijd en verlenging onder Zichtbaarheid. Bij een nieuwe biedronde hangt je positie van de uitkomst af.</p>
              <div className="checks">
                {KEEP.map(t => <div key={t}><CheckCircle2 />{t}</div>)}
              </div>
            </details>
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
            <FoundingBlock />
            <ToLink to="/voor-restaurants/pakketten">Vergelijk de pakketten</ToLink>
            <ToLink to="/eigenaar/zichtbaarheid">Naar Zichtbaarheid in je dashboard</ToLink>
          </div>
        </Box>

        <Box title="Drie soorten plekken">
          <div className="inner stack">
            {KINDS.map(([name, cents, text]) => (
              <div key={name} className="stack">
                <div className="split">
                  <h3>{name}</h3>
                  <div className="price">
                    <strong>Vanaf {euroCents(cents)}</strong>
                    <span>per maand</span>
                    <small>excl. btw</small>
                  </div>
                </div>
                <p>{text}</p>
              </div>
            ))}
            <p>Gasten zien altijd dat een plek betaald is: je staat er met het label Betaald. Zo blijft Dishloopr eerlijk voor gasten, en daarmee waardevol voor jou.</p>
          </div>
        </Box>

        <Box title="Hoe de prijs ontstaat">
          <div className="inner stack">
            <p>Elke combinatie van gerecht en stad heeft een eigen prijs, de lijstprijs. Die hangt af van twee dingen die we zelf meten:</p>
            <div className="checks">
              <div><CheckCircle2 /><span><b>Hoe vaak gasten erop zoeken.</b> Veel zoekopdrachten naar sushi in Amsterdam betekent veel gasten, dus een hogere prijs.</span></div>
              <div><CheckCircle2 /><span><b>Hoeveel restaurants het gerecht serveren.</b> Meer restaurants betekent meer vraag naar dezelfde plekken.</span></div>
            </div>
            <p>
              Rustige combinaties blijven op de basisprijs ({base} of {euroCents(PRICES.uitgelicht.from)}). Drukke combinaties worden in
              stappen van €5 duurder, tot maximaal vijf keer de basisprijs. Je ziet de lijstprijs altijd voordat je iets koopt of biedt.
            </p>
          </div>
        </Box>

        <Box title="Zo krijg je een plek">
          <div className="inner stack">
            {STEPS.map(([title, lines], i) => (
              <div key={title}>
                <h3>{i + 1}. {title}</h3>
                {lines.map(l => <p key={l}>{l}</p>)}
              </div>
            ))}
          </div>
        </Box>

        <Box title="Wat je betaalt na een veiling">
          <div className="inner stack">
            <p>
              Je betaalt <b>nooit je eigen bod</b>. Alle winnaars betalen hetzelfde bedrag: het hoogste bod dat net niet won, en minimaal
              de lijstprijs. Daardoor kun je gewoon bieden wat een plek je echt waard is. Hoger bieden verhoogt je kans, maar niet je prijs.
            </p>
            <h3>Voorbeeld: Vraag doorsturen voor biefstuk in Den Haag, {SLOTS} plekken, lijstprijs {base}</h3>
            <Lines rows={EXAMPLE.map(b => {
              const wins = example.winners.some(w => w.name === b.name);
              return [`${b.name} biedt ${formatEuroCents(b.cents)}`, wins
                ? <Tag t="green">Plek, betaalt {formatEuroCents(example.priceCents)}</Tag>
                : <Tag>Op de wachtlijst</Tag>];
            })} />
            <p>
              A, B en C krijgen een plek en betalen alle drie {formatEuroCents(example.priceCents)} per maand: het bod van D, het hoogste
              bod dat net niet won. D blijft op de wachtlijst en krijgt de eerste plek die vrijkomt.
            </p>
            <hr />
            <h3>Probeer het zelf ({SLOTS} plekken, lijstprijs {base})</h3>
            <div className="cols">
              {bids.map((b, i) => (
                <label key={i} className="field">
                  Bod {i + 1} (€)
                  <input inputMode="decimal" value={b}
                    onChange={e => setBids(prev => prev.map((x, j) => (j === i ? e.target.value : x)))} />
                </label>
              ))}
            </div>
            <p className="bidnote" role="status">{outcome}</p>
          </div>
        </Box>
      </div>
    </PublicOwnerShell>
  );
}
