// Claim of one restaurant, as in the approved owner mockup (handover bron/app.jsx, claims() and statusClaim()).
// Real wiring only: verify-claim for status, claim start, domain code and manual proof; proof files go to the
// claim-proofs bucket. On the web an owner can also pay €1 from the business bank account (create-verification-checkout);
// the bank's account holder name then goes to the admin for review. The mockup's example code, example proof and example dates are left out.
import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ChevronLeft, Clock3, Eye, FileText, Landmark, Loader2, Mail, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { ClaimCodeForm, claimCall as call, type ClaimCodeState } from '@/components/claims/ClaimCodeForm';
import { PublicOwnerShell } from '@/components/eigenaar/PublicOwnerShell';
import { B, Box, Photo, Row, Tag, To } from '@/components/eigenaar/ui';
import { ClaimSteps } from '@/components/eigenaar/claim/ClaimSteps';
import { SEOHead } from '@/components/seo/SEOHead';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { sendAnalyticsEvent } from '@/lib/cookieConsent';
import { optimizedImage } from '@/lib/imageUrl';
import { sellsWebPackages } from '@/lib/native';

type Status = {
  claimStatus: string | null;
  isOwner: boolean;
  websiteDomain: string | null;
  openClaim: { id: string; status: string; method: string | null; manualSubmitted: boolean; codeState: ClaimCodeState } | null;
};
type Claimable = { id: string; name: string; slug: string; is_active: boolean; menu_count: number; menu_minimum: number };
type Route = 'choose' | 'email' | 'manual' | 'pending' | 'done';

const MAX_FILES = 5;
const proofInfo = 'We beoordelen je aanvraag binnen 2 werkdagen. Je krijgt de uitslag per e-mail.';
const dayFormat = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });

export default function ClaimRestaurantPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [codeState, setCodeState] = useState<ClaimCodeState | null>(null);
  const [restaurant, setRestaurant] = useState<Claimable | null>(null);
  const [place, setPlace] = useState<{ line: string; image: string | null }>({ line: '', image: null });
  const [notFound, setNotFound] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [route, setRoute] = useState<Route>('choose');
  const [claimId, setClaimId] = useState<string | null>(null);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [email, setEmail] = useState('');
  // Back from the €1 payment: the webhook marks the claim, so read the status again until it does.
  const paid = new URLSearchParams(location.search).get('betaald') === '1';
  const [poll, setPoll] = useState(0);

  useEffect(() => {
    if (user) sessionStorage.removeItem('postAuthRedirect');
  }, [user]);

  useEffect(() => {
    if (!slug) return;
    // RPC instead of a table read: restaurants hidden for an incomplete menu are claimable too.
    supabase.rpc('claimable_restaurant' as never, { p_slug: slug } as never).then(({ data }) => {
      const row = (data as unknown as Claimable[] | null)?.[0];
      if (!row) { setNotFound(true); return; }
      setRestaurant(row);
      // Address and photo for the venue line; hidden restaurants are not readable here, so their line stays empty.
      supabase.from('restaurants').select('address, images, cities(name)').eq('id', row.id).maybeSingle().then(({ data: r }) => {
        if (r) setPlace({ line: [r.address, r.cities?.name].filter(Boolean).join(' · '), image: r.images?.[0] ?? null });
      });
    });
  }, [slug]);

  useEffect(() => {
    if (!user || !restaurant) return;
    call({ action: 'status', restaurantId: restaurant.id })
      .then((s: Status) => {
        setStatus(s);
        if (s.websiteDomain) setEmail((e) => e || `info@${s.websiteDomain}`);
        if (s.openClaim) {
          setClaimId(s.openClaim.id);
          if (s.openClaim.manualSubmitted) {
            setRoute('pending');
            supabase.from('restaurant_claims').select('verification_proof').eq('id', s.openClaim.id).maybeSingle().then(({ data }) => {
              const at = (data?.verification_proof as { submitted_at?: string } | null)?.submitted_at;
              if (at) setSubmittedAt(at);
            });
          } else if (s.openClaim.method === 'domain_email') {
            setCodeState(s.openClaim.codeState);
            if (s.openClaim.codeState.email) setEmail(s.openClaim.codeState.email);
            setRoute(s.openClaim.codeState.sentAt ? 'email' : 'choose');
          } else if (new URLSearchParams(location.search).get('stap') === 'code') setRoute('email');
        }
        if (paid && !s.openClaim?.manualSubmitted && !s.isOwner && poll < 15) setTimeout(() => setPoll((n) => n + 1), 2000);
      })
      .catch((e: Error) => toast.error(e.message));
  }, [user, restaurant, location.search, paid, poll]);

  if (!authLoading && !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  const go = (r: Route) => { setFormErr(''); setRoute(r); };

  const ensureClaim = async (claimRoute: 'email' | 'manual' | 'payment') => {
    if (claimId) return claimId;
    if (!restaurant) throw new Error('Restaurant niet gevonden');
    sendAnalyticsEvent('claim_start', { restaurant_slug: restaurant.slug, route: claimRoute });
    const r = await call({ action: 'start_claim', restaurantId: restaurant.id });
    setClaimId(r.claimId);
    return r.claimId as string;
  };

  const payEuro = async () => {
    if (busy || !restaurant) return;
    setBusy(true);
    setFormErr('');
    try {
      const id = await ensureClaim('payment');
      const { data, error } = await supabase.functions.invoke('create-verification-checkout', { body: { claimId: id, restaurantId: restaurant.id } });
      if (error || !data?.url) throw new Error(data?.error || 'De betaling kon niet starten. Probeer het later opnieuw.');
      window.location.href = data.url;
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'De betaling kon niet starten');
      setBusy(false);
    }
  };

  const sendCode = async (e: FormEvent) => {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    // Same rule as verify-claim domainMatches: the domain itself or a subdomain of it.
    const domainPart = address.split('@')[1]?.replace(/^www\./, '') ?? '';
    const domain = status?.websiteDomain ?? '';
    if (!domain || !(domainPart === domain || domainPart.endsWith('.' + domain))) {
      setFormErr(`Gebruik een e-mailadres dat eindigt op @${domain}.`);
      return;
    }
    // A code already went to this address: continue with it instead of sending another one.
    if (codeState?.sentAt && codeState.email === address) { go('email'); return; }
    setBusy(true);
    setFormErr('');
    try {
      const id = await ensureClaim('email');
      const result = await call({ action: 'send_domain_code', claimId: id, email: address });
      setCodeState({ id, email: address, sentAt: result.sentAt, expiresAt: result.expiresAt, attempts: 0 });
      setRoute('email');
      toast.success(`Code verstuurd naar ${address}`);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Versturen mislukt');
    } finally { setBusy(false); }
  };

  const submitManual = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const files = (form.getAll('bewijs') as File[]).filter((f) => f.size > 0);
    const fullName = String(form.get('name') ?? '').trim();
    const jobTitle = String(form.get('role') ?? '').trim();
    const phone = String(form.get('phone') ?? '').replace(/\s+/g, '');
    if (!files.length) return setFormErr('Kies een bestand.');
    if (files.length > MAX_FILES) return setFormErr('Kies maximaal 5 bestanden.');
    if (files.some((f) => !f.type.startsWith('image/') && f.type !== 'application/pdf')) return setFormErr('Gebruik een foto of pdf.');
    // Same rule as verify-claim submit_manual.
    if (!/^\+?[0-9]{8,15}$/.test(phone)) return setFormErr('Vul een geldig telefoonnummer in, alleen cijfers en eventueel een + vooraan.');
    if (!user) return setFormErr('Log eerst in.');
    setBusy(true);
    setFormErr('');
    try {
      const id = await ensureClaim('manual');
      const paths: string[] = [];
      for (const f of files) {
        const ext = (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
        const path = `${user.id}/${id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from('claim-proofs').upload(path, f, { contentType: f.type });
        if (error) throw new Error(`Uploaden mislukt: ${error.message}`);
        paths.push(path);
      }
      await call({ action: 'submit_manual', claimId: id, files: paths, fullName, jobTitle, phone });
      sendAnalyticsEvent('claim_submitted', { restaurant_slug: restaurant?.slug || '', route: 'manual' });
      setSubmittedAt(new Date().toISOString());
      setJustSubmitted(true);
      go('pending');
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Indienen mislukt');
    } finally { setBusy(false); }
  };

  const alreadyClaimed = status && status.claimStatus === 'verified_owner' && !status.isOwner;
  const domain = status?.websiteDomain;
  const back = () => (route === 'email' || route === 'manual' ? go('choose') : navigate('/claim'));

  const statusClaim = () => (
    <Box cls="pending">
      <div className="pad stack">
        <div className="split">
          <Tag t="ochre"><Clock3 size={15} />In controle</Tag>
          {justSubmitted && <Tag t="blue">nieuw</Tag>}
        </div>
        <h2>Je aanvraag is ontvangen</h2>
        <p>We controleren je bewijs voor <b>{restaurant?.name}</b> binnen 2 werkdagen. Je krijgt de uitslag per e-mail.</p>
        <ol className="timeline">
          <li><CheckCircle2 />{submittedAt ? `Ingediend op ${dayFormat.format(new Date(submittedAt))}` : 'Ingediend'}</li>
          <li><Clock3 />Controle binnen 2 werkdagen</li>
          <li><Mail />Uitslag per e-mail</li>
        </ol>
        <small>Je hoeft geen tweede aanvraag te doen.</small>
        {restaurant?.is_active && (
          <B i={Eye} onClick={() => navigate(`/restaurant/${restaurant.slug}`)}>Bekijk je huidige pagina</B>
        )}
      </div>
    </Box>
  );

  return (
    <PublicOwnerShell>
      <SEOHead title="Restaurant claimen | Dishloopr" description="Claim je restaurant gratis op Dishloopr." noindex />
      <div className="narrow claim">
        <button className="link" type="button" onClick={back}>
          <ChevronLeft size={17} />
          Terug
        </button>
        <ClaimSteps idx={1} />
        {notFound ? (
          <Box>
            <div className="pad stack">
              <h1>Restaurant niet gevonden</h1>
              <p>Controleer de link of zoek je restaurant opnieuw.</p>
              <To onClick={() => navigate('/claim')}>Zoek je restaurant</To>
            </div>
          </Box>
        ) : !restaurant || !status ? (
          <Box>
            <div className="pad stack" role="status" aria-label="Laden">
              <Loader2 className="animate-spin" size={22} />
            </div>
          </Box>
        ) : route === 'pending' && !status.isOwner ? (
          statusClaim()
        ) : (
          <Box>
            <div className="pad stack">
              <Photo src={place.image ? optimizedImage(place.image, { width: 112 }) : null} name={restaurant.name} line={place.line} />
              <hr />
              {!restaurant.is_active && (
                <p className="warning">
                  {restaurant.name} is nog niet zichtbaar voor gasten: daarvoor zijn minimaal {restaurant.menu_minimum} gerechten nodig en we kennen er nu {restaurant.menu_count}. Na het claimen vul je je menu aan. Zodra je op {restaurant.menu_minimum} gerechten staat, ben je automatisch zichtbaar.
                </p>
              )}
              {status.isOwner ? (
                <>
                  <h1>Je bent al de eigenaar</h1>
                  <p>Je beheert deze pagina al via je dashboard.</p>
                  <B kind="primary" onClick={() => navigate('/eigenaar/vandaag')}>Naar je dashboard<ArrowRight /></B>
                </>
              ) : alreadyClaimed ? (
                <>
                  <h1 className="inlineTitle"><ShieldAlert size={22} />Dit restaurant is al geclaimd</h1>
                  <p>Klopt dit niet? Neem contact met ons op.</p>
                  <To onClick={() => navigate('/contact')}>Neem contact op</To>
                </>
              ) : route === 'done' ? (
                <>
                  <h1>Je bent geverifieerd</h1>
                  <p role="status">We sturen je door naar je dashboard.</p>
                </>
              ) : route === 'choose' ? (
                <>
                  <h1>Bevestig je toegang</h1>
                  <p>Alleen de eigenaar of een bevoegde medewerker mag deze pagina beheren.</p>
                  {domain ? (
                    <form onSubmit={sendCode} className="stack">
                      <h3 className="inlineTitle"><Mail size={20} />Code per e-mail</h3>
                      <label className="field">
                        Zakelijk e-mailadres
                        <input name="mail" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                      </label>
                      <B kind="primary" type="submit" disabled={busy}>
                        {busy && <Loader2 className="animate-spin" />}
                        {codeState?.sentAt && codeState.email === email.trim().toLowerCase() ? 'Verder met je code' : 'Stuur mijn code'}
                        <ArrowRight />
                      </B>
                    </form>
                  ) : (
                    <div className="stack">
                      <h3 className="inlineTitle"><Mail size={20} />Code per e-mail</h3>
                      <p>Niet beschikbaar: we kennen geen website met een eigen domein van dit restaurant. Upload een bewijsstuk.</p>
                    </div>
                  )}
                  <div className="or">of</div>
                  <Row i={FileText} label="Upload een bewijsstuk" desc="Geen zakelijk e-mailadres? Controle binnen 2 werkdagen." action={() => go('manual')} />
                  {sellsWebPackages() && (
                    <Row i={Landmark} label="Betaal €1 met je zakelijke rekening" desc="Via iDEAL of Bancontact, excl. btw. Wij vergelijken de rekeninghouder met je bedrijf. Controle binnen 2 werkdagen." action={payEuro} disabled={busy} />
                  )}
                  {paid && <p role="status">We wachten op de bevestiging van je bank. Dit duurt meestal een paar seconden; ververs de pagina als het langer duurt.</p>}
                  <small>Claimen met e-mail of een bewijsstuk is gratis.</small>
                </>
              ) : route === 'email' && codeState ? (
                <>
                  <h1>Vul je code in</h1>
                  <p>Bekijk de e-mail op je adres bij <b>@{domain ?? codeState.email.split('@')[1]}</b>. De code blijft 30 minuten geldig.</p>
                  <ClaimCodeForm
                    heading={false}
                    initial={codeState}
                    onVerified={() => {
                      go('done');
                      toast.success('Je bent geverifieerd. Welkom bij Dishloopr!');
                      navigate('/eigenaar/vandaag?welcome=1');
                    }}
                  />
                  <To onClick={() => go('manual')}>Liever een bewijsstuk uploaden</To>
                </>
              ) : route === 'email' ? (
                // ?stap=code without a sent code: ask for the address first.
                <>
                  <h1>Vul je code in</h1>
                  <p>Er is nog geen code verstuurd. Vraag eerst een code aan.</p>
                  <B kind="primary" onClick={() => go('choose')}>Stuur mijn code<ArrowRight /></B>
                </>
              ) : (
                <>
                  <h1>Bewijs van eigendom</h1>
                  <p>{proofInfo}</p>
                  <form className="stack" onSubmit={submitManual}>
                    <label className="field">
                      Volledige naam
                      <input name="name" required autoComplete="name" maxLength={120} />
                    </label>
                    <div className="cols">
                      <label className="field">
                        Functie
                        <input name="role" required autoComplete="organization-title" maxLength={120} />
                      </label>
                      <label className="field">
                        Telefoonnummer
                        <input name="phone" type="tel" required autoComplete="tel" />
                      </label>
                    </div>
                    <label className="field">
                      Bewijsstuk
                      <input type="file" name="bewijs" multiple accept="image/*,application/pdf" onChange={() => setFormErr('')} />
                    </label>
                    <small>Maximaal 5 foto’s of pdf’s, zoals een factuur of een KvK-uittreksel.</small>
                    <B kind="primary" type="submit" disabled={busy}>
                      {busy && <Loader2 className="animate-spin" />}
                      Aanvraag indienen
                      <ArrowRight />
                    </B>
                  </form>
                </>
              )}
              {formErr && <p role="alert" className="error">{formErr}</p>}
            </div>
          </Box>
        )}
      </div>
    </PublicOwnerShell>
  );
}
