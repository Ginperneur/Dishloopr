// Public landing for restaurant owners, as in the approved mockup (handover Dishloopr-Eigenaren, landing()).
// The search hands the name to /claim; the example restaurant of the mockup is left out (no fictional data).
import { type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, ChevronRight, Megaphone, Plus, Search, ShieldCheck, Store } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { B } from '@/components/eigenaar/ui';
import { PublicOwnerShell } from '@/components/eigenaar/PublicOwnerShell';
import heroImg from '@/assets/eigenaar/landing-3.webp';
import thumbImg from '@/assets/eigenaar/landing-4.webp';

export default function VoorRestaurantsPage() {
  const navigate = useNavigate();
  const claim = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('zaak') ?? '').trim();
    navigate('/claim' + (q ? '?zoek=' + encodeURIComponent(q) : ''));
  };
  return (
    <PublicOwnerShell>
      <SEOHead
        title="Voor restaurants | Dishloopr"
        description="Laat gasten je vinden op je gerechten. Claim je restaurant gratis op Dishloopr en houd je menukaart zelf bij."
      />
      <section className="hero">
        <div className="copy">
          <div className="kicker"><Store size={17} />Voor restaurants</div>
          <h1>Laat je vinden op <em>je gerechten.</em></h1>
          <p>Gasten zoeken op wat ze willen eten. Laat ze zien welke gerechten jij op de kaart hebt en waar ze je kunnen vinden.</p>
          <form onSubmit={claim} className="claimsearch">
            <label>
              <Search size={20} />
              <input aria-label="Naam van je restaurant" name="zaak" placeholder="Naam van je restaurant" />
            </label>
            <B kind="primary" type="submit">Claim gratis<ArrowRight /></B>
          </form>
          <div className="proofline">
            <CheckCircle2 size={16} /> Gratis beheer <span /> <CheckCircle2 size={16} /> Geen betaalgegevens nodig
          </div>
        </div>
        <div className="art">
          <img src={heroImg} alt="Ramen met ei, bosui en nori" width={1080} height={1000} />
          <div className="queryphoto"><Search size={18} />Ramen in Utrecht</div>
          <button type="button" className="floating" onClick={() => navigate('/claim')}>
            <img alt="" src={thumbImg} width={72} height={72} />
            <span>
              <b>Je eigen uitnodiging</b>
              <small>Je plek per gerecht in je stad</small>
              <span className="miniLink">Zoek je restaurant <ArrowRight size={14} /></span>
            </span>
            <ChevronRight size={19} />
          </button>
        </div>
      </section>
      <section className="how">
        <h2>Zo werkt het</h2>
        <div className="howgrid">
          {([
            [ShieldCheck, 'Claim je restaurant', 'Bevestig je toegang met een zakelijke mailcode of een bewijsstuk.', '/claim'],
            [BookOpen, 'Vul je menukaart aan', 'Kies waar je bekend om staat en houd je gegevens bij.', '/eigenaar/pagina'],
            [Megaphone, 'Kies extra zichtbaarheid', 'Bekijk de betaalde plekken. Je gewone positie verandert niet.', '/voor-restaurants/pakketten'],
          ] as const).map(([I, t, s, to]) => (
            <button key={t} type="button" onClick={() => navigate(to)}>
              <I size={23} />
              <div><h3>{t}</h3><p>{s}</p></div>
              <ChevronRight size={18} />
            </button>
          ))}
        </div>
      </section>
      <div className="publicProof">
        <div>
          <h2>Wat krijgen gasten te zien?</h2>
          <p>Op je uitnodiging zie je voor welke gerechten je al in de eerste tien resultaten staat. Bekijk ook welke gegevens nog ontbreken.</p>
          <Link className="link" to="/claim">Zoek je restaurant<ArrowRight size={15} /></Link>
        </div>
        <div>
          <h2>Wat kost het?</h2>
          <p>Je claim en het beheer van je menu zijn gratis. Voor een extra plek kies je zelf de pagina en de looptijd.</p>
          <Link className="link" to="/voor-restaurants/pakketten">Vergelijk alle prijzen<ArrowRight size={15} /></Link>
        </div>
      </div>
      <div className="bottomPublic">
        <div>
          <h2>Staat je restaurant er al op?</h2>
          <p>Zoek je zaak of meld een nieuw restaurant aan.</p>
        </div>
        <B i={Plus} onClick={() => navigate('/add-restaurant')}>Restaurant aanmelden</B>
      </div>
      <div className="faq">
        <details>
          <summary>Waarom controleert Dishloopr mijn aanvraag?</summary>
          <p>Zo houden we de toegang bij de eigenaar en het team. Is je pagina al geclaimd? Neem dan contact op.</p>
        </details>
        <details>
          <summary>Kan een collega ook helpen?</summary>
          <p>Met Owner Pro kun je je team beheren. Controleer per vestiging wie toegang heeft.</p>
        </details>
      </div>
    </PublicOwnerShell>
  );
}
