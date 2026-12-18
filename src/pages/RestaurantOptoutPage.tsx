// Opt-out and change requests for restaurants, as in the approved mockup (handover bron/app.jsx, 'afmelden').
// One action stops outreach mail (?t=<afmeld_token> from the mail); the form sends a request to the team.
import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { SEOHead } from '@/components/seo/SEOHead';
import { B, Box, Heading } from '@/components/eigenaar/ui';
import { PublicOwnerShell } from '@/components/eigenaar/PublicOwnerShell';
import { supabase } from '@/integrations/supabase/client';
import { optimizedImage } from '@/lib/imageUrl';

const schema = z.object({
  naam_restaurant: z.string().trim().min(1, 'Vul de restaurantnaam in').max(200),
  website: z.string().trim().max(300).optional(),
  email: z.string().trim().email('Vul een geldig e-mailadres in').max(255),
  naam: z.string().trim().min(1, 'Vul je naam in').max(120),
  soort: z.enum(['geen_mail', 'verwijderen', 'gegevens_aanpassen']),
  toelichting: z.string().trim().max(2000).optional(),
});

const OPTIONS = [
  { v: 'geen_mail', l: 'Geen uitnodigingen meer' },
  { v: 'gegevens_aanpassen', l: 'Gegevens aanpassen' },
  { v: 'verwijderen', l: 'Pagina verwijderen' },
] as const;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field">{label}{children}</label>;
}

export default function RestaurantOptoutPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const slug = params.get('slug') || '';
  const token = params.get('t') || '';
  const [form, setForm] = useState({
    naam_restaurant: params.get('naam') || '', website: '', email: '', naam: '', soort: '', toelichting: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [quick, setQuick] = useState<'idle' | 'busy' | 'error'>('idle');

  // The restaurant card of the mockup; only active restaurants are public, otherwise the name from the link.
  const { data: venue } = useQuery({
    queryKey: ['optout-restaurant', slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const { data } = await supabase.from('restaurants')
        .select('name, address, images, city:cities!restaurants_city_id_fkey(name)')
        .eq('slug', slug).eq('is_active', true).maybeSingle();
      return data;
    },
  });
  const restaurantName = venue?.name || form.naam_restaurant;
  const known = Boolean(params.get('naam') || venue);
  // With a working mail link, "geen mail" is the one action above the form.
  const options = token && quick !== 'error' ? OPTIONS.slice(1) : OPTIONS;
  const soort = form.soort || options[0].v;

  const done = (msg: string) => {
    toast.success(msg);
    navigate('/voor-restaurants/bedankt');
  };

  const quickUnsubscribe = async () => {
    setQuick('busy');
    const { data, error: err } = await supabase.rpc('outreach_unsubscribe', { p_token: token });
    // The function returns the restaurant name, or null when the token matches no contact.
    if (err || !data) { setQuick('error'); return; }
    done(`Je bent afgemeld. ${data} krijgt geen mails meer van ons.`);
  };

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = schema.safeParse({ ...form, naam_restaurant: restaurantName, soort });
    if (!p.success) { setError(p.error.issues[0].message); return; }
    setError(null); setBusy(true);
    const d = p.data;
    const { error: err } = await supabase.rpc('request_restaurant_optout', {
      p_restaurant_slug: slug || null, p_restaurant_naam: d.naam_restaurant, p_website: d.website || null,
      p_email: d.email, p_naam: d.naam, p_soort: d.soort, p_toelichting: d.toelichting || null,
    } as never);
    setBusy(false);
    if (err) { setError('Er ging iets mis. Probeer het opnieuw of mail privacy@dishloopr.com.'); return; }
    done('Ontvangen. Je ontvangt geen mails meer; verzoeken om te verwijderen of aan te passen handelen we binnen 5 werkdagen af.');
  };

  const photo = venue?.images?.[0];

  return (
    <PublicOwnerShell>
      <SEOHead title="Gegevens aanpassen of verwijderen | Dishloopr" description="Restauranteigenaren kunnen hier e-mails stoppen of gegevens laten aanpassen of verwijderen." noindex />
      <div className="narrow">
        <Heading title="Wat wil je aanpassen?" />
        <Box>
          <div className="pad stack">
            {known && (
              <div className="venue">
                {photo
                  ? <img alt="" src={optimizedImage(photo, { width: 112 })} width={56} height={56} />
                  : <span aria-hidden="true" className="noimg" />}
                <span>
                  <b>{restaurantName}</b>
                  {venue?.address && <small>{venue.address}{venue.city?.name && ` · ${venue.city.name}`}</small>}
                </span>
              </div>
            )}
            {token && quick !== 'error' && (
              <>
                <B onClick={quickUnsubscribe} disabled={quick === 'busy'}>
                  {quick === 'busy' ? 'Bezig…' : 'Geen uitnodigingen meer'}
                </B>
                <hr />
              </>
            )}
            {quick === 'error' && (
              <p role="alert" className="error">Deze afmeldlink werkt niet. Kies hieronder Geen uitnodigingen meer.</p>
            )}
            <form className="stack" onSubmit={submit} noValidate>
              {!known && (
                <>
                  <Field label="Restaurantnaam">
                    <input value={form.naam_restaurant} onChange={set('naam_restaurant')} required />
                  </Field>
                  <Field label="Website (optioneel)">
                    <input value={form.website} onChange={set('website')} />
                  </Field>
                </>
              )}
              <Field label={token && quick !== 'error' ? 'Ander verzoek' : 'Wat wil je?'}>
                <select value={soort} onChange={set('soort')}>
                  {options.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
                </select>
              </Field>
              <Field label="Toelichting">
                <textarea rows={4} value={form.toelichting} onChange={set('toelichting')} />
              </Field>
              <Field label="E-mailadres">
                <input type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
              </Field>
              <Field label="Je naam">
                <input autoComplete="name" value={form.naam} onChange={set('naam')} required />
              </Field>
              {error && <p role="alert" className="error">{error}</p>}
              <B type="submit" kind="primary" disabled={busy}>{busy ? 'Versturen…' : 'Verzoek indienen'}</B>
            </form>
          </div>
        </Box>
      </div>
    </PublicOwnerShell>
  );
}
