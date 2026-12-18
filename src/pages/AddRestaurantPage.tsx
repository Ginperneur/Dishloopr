// Register a restaurant that is not on Dishloopr yet. Layout of the approved owner mockup
// (bron/app.jsx publicExtra, branch 'aanmelden', with the claim flow's steps and venue list);
// the search-first step, auth gate, validation and real inserts are unchanged.
import { useState, useCallback, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { SEOHead } from '@/components/seo/SEOHead';
import { PublicOwnerShell } from '@/components/eigenaar/PublicOwnerShell';
import { B, Box, Heading, Icon, Photo, Tag } from '@/components/eigenaar/ui';
import { ToLink } from '@/components/eigenaar/publiek/blokken';
import {
  Store, Loader2, CheckCircle2, Check, ChevronLeft, ChevronRight, Search, FileEdit, Mail, X,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

// Google Maps Platform EEA terms: a Google result may prefill the form the owner checks and
// submits, but only place_id is stored as is. No Google ratings, opening hours, coordinates or
// photos are saved (docs/google-places-compliance.md).
interface GooglePlaceResult {
  place_id: string;
  name: string;
  address: string;
  phone?: string;
  website?: string;
  price_level?: number;
  is_local?: boolean;
  restaurant_id?: string;
  claim_status?: string;
}

interface FormData {
  name: string;
  address: string;
  postalCode: string;
  cityName: string;
  phone: string;
  website: string;
  cuisines: string[];
  priceLevel: number;
  notes: string;
  placeId: string | null;
}

type Step = 'search' | 'select' | 'details' | 'submitting' | 'done';

const CUISINE_OPTIONS = [
  'Italiaans', 'Frans', 'Japans', 'Chinees', 'Mexicaans', 'Thais', 'Indiaas',
  'Grieks', 'Turks', 'Koreaans', 'Vietnamees', 'Amerikaans', 'Nederlands',
  'Mediterraans', 'Fusion', 'Steakhouse', 'Seafood', 'Vegetarisch', 'Vegan'
];

export default function AddRestaurantPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  // Search state
  const [searchName, setSearchName] = useState('');
  const [searchCity, setSearchCity] = useState('');
  const [searchResults, setSearchResults] = useState<GooglePlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Flow state
  const [step, setStep] = useState<Step>('search');
  const [selectedResult, setSelectedResult] = useState<GooglePlaceResult | null>(null);
  const [isManualEntry, setIsManualEntry] = useState(false);

  // Form state
  const [formData, setFormData] = useState<FormData>({
    name: '', address: '', postalCode: '', cityName: '', phone: '', website: '',
    cuisines: [], priceLevel: 2, notes: '',
    placeId: null,
  });

  // Proof docs
  const [proofFiles, setProofFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [sendingMagicLink, setSendingMagicLink] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = useCallback(async () => {
    if (!searchName.trim()) {
      setError('Vul een restaurantnaam in.');
      return;
    }

    setError('');
    setSearching(true);
    setHasSearched(true);
    setSearchResults([]);

    try {
      const { data, error } = await supabase.functions.invoke('google-places-search', {
        body: { query: searchName.trim(), city: searchCity.trim() || undefined, includeLocal: true }
      });

      if (error) throw error;
      setSearchResults(data?.results || []);
    } catch (err) {
      console.error('Search error:', err);
      setError('Zoeken mislukt. Probeer het opnieuw.');
    } finally {
      setSearching(false);
    }
  }, [searchName, searchCity]);

  const handleSelectResult = (result: GooglePlaceResult) => {
    setError('');
    // If already in database & claimed, warn user
    if (result.is_local && result.claim_status === 'verified_owner') {
      setError('Dit restaurant is al geclaimd door een andere eigenaar.');
      return;
    }

    // If already in database but unclaimed, redirect to claim
    if (result.is_local && result.restaurant_id) {
      toast.info('Dit restaurant staat al op Dishloopr. Je kunt het claimen!');
      navigate(`/claim?restaurant=${result.restaurant_id}`);
      return;
    }

    setSelectedResult(result);

    // Extract city from address
    const addressParts = result.address?.split(',') || [];
    const cityFromAddress = addressParts.length >= 2
      ? addressParts[addressParts.length - 2]?.trim().replace(/^\d{4}\s?[A-Z]{2}\s*/, '') || ''
      : '';

    setFormData({
      name: result.name || '',
      address: result.address || '',
      postalCode: '',
      cityName: cityFromAddress || searchCity,
      phone: result.phone || '',
      website: result.website || '',
      cuisines: [],
      priceLevel: result.price_level || 2,
      notes: '',
      placeId: result.place_id || null,
    });

    setIsManualEntry(false);
    setStep('details');
  };

  const handleManualEntry = () => {
    setError('');
    setSelectedResult(null);
    setIsManualEntry(true);
    setFormData({
      name: searchName, address: '', postalCode: '', cityName: searchCity,
      phone: '', website: '', cuisines: [], priceLevel: 2, notes: '',
      placeId: null,
    });
    setStep('details');
  };

  const handleCuisineToggle = (cuisine: string) => {
    setFormData(prev => ({
      ...prev,
      cuisines: prev.cuisines.includes(cuisine)
        ? prev.cuisines.filter(c => c !== cuisine)
        : [...prev.cuisines, cuisine]
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(file => {
      const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
      return validTypes.includes(file.type) && file.size <= 10 * 1024 * 1024;
    });
    setProofFiles(prev => [...prev, ...validFiles].slice(0, 5));
  };

  const handleSubmit = async () => {
    if (!user) { setError('Je moet ingelogd zijn.'); return; }
    if (!formData.name || !formData.address || !formData.cityName) {
      setError('Vul naam, adres en plaats in.');
      return;
    }

    setError('');
    setStep('submitting');
    setLoading(true);

    try {
      // Get or create city
      let cityId: string;
      const { data: existingCity } = await supabase
        .from('cities')
        .select('id')
        .ilike('name', formData.cityName.trim())
        .maybeSingle();

      if (existingCity) {
        cityId = existingCity.id;
      } else {
        const { data: newCity, error: cityError } = await supabase
          .from('cities')
          .insert({
            name: formData.cityName.trim(),
            slug: formData.cityName.trim().toLowerCase().replace(/\s+/g, '-'),
            country_code: 'NL'
          })
          .select('id')
          .single();

        if (cityError) throw cityError;
        cityId = newCity.id;
      }

      // Check duplicate
      const { data: duplicate } = await supabase
        .from('restaurants')
        .select('id, name, claim_status')
        .eq('city_id', cityId)
        .ilike('name', formData.name.trim())
        .maybeSingle();

      if (duplicate) {
        setStep('details');
        setLoading(false);
        if (duplicate.claim_status === 'verified_owner') {
          setError('Dit restaurant bestaat al en is geclaimd.');
        } else {
          toast.info('Dit restaurant bestaat al op Dishloopr!');
          navigate(`/claim?restaurant=${duplicate.id}`);
        }
        return;
      }

      const slug = formData.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') + '-' + Date.now().toString(36);

      // Create restaurant
      const { data: restaurant, error: restaurantError } = await supabase
        .from('restaurants')
        .insert({
          name: formData.name.trim(),
          slug,
          address: formData.address.trim(),
          postal_code: formData.postalCode || null,
          city_id: cityId,
          phone: formData.phone || null,
          website_url: formData.website || null,
          cuisines: formData.cuisines.length > 0 ? formData.cuisines : null,
          price_level: formData.priceLevel,
          google_place_id: formData.placeId && !formData.placeId.startsWith('local_') ? formData.placeId : null,
          claimed_by_owner_id: user.id,
          claim_status: 'claimed_unverified',
          is_active: false,
          added_by_source: 'owner',
        })
        .select('id')
        .single();

      if (restaurantError) throw restaurantError;

      // Create claim request
      const { data: claimRequest, error: claimError } = await supabase
        .from('claim_requests')
        .insert({
          restaurant_id: restaurant.id,
          user_id: user.id,
          notes: formData.notes || 'Nieuw restaurant toegevoegd door eigenaar',
          status: 'pending',
        })
        .select('id')
        .single();

      if (claimError) throw claimError;

      // Upload proof files
      if (proofFiles.length > 0) {
        const uploadedUrls: string[] = [];
        for (const file of proofFiles) {
          const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('menus')
            .upload(`claim-documents/${claimRequest.id}/${fileName}`, file);
          if (!uploadError && uploadData) uploadedUrls.push(uploadData.path);
        }
        if (uploadedUrls.length > 0) {
          await supabase
            .from('claim_requests')
            .update({ proof_documents: uploadedUrls })
            .eq('id', claimRequest.id);
        }
      }

      // Ensure user has owner role
      const { data: existingRole } = await supabase
        .from('user_roles')
        .select('id')
        .eq('user_id', user.id)
        .eq('role', 'owner')
        .maybeSingle();

      if (!existingRole) {
        await supabase
          .from('user_roles')
          .insert({ user_id: user.id, role: 'owner' });
      }

      // Auto-detect reservation provider in background (Zenchef/TheFork/OpenTable/...)
      if (formData.website) {
        supabase.functions.invoke('detect-reservation-links', {
          body: { restaurantId: restaurant.id, forceRefresh: true },
        }).catch(err => console.error('Failed to detect reservation link:', err));
      }

      setStep('done');
      toast.success('Restaurant ingediend voor review!');
      // Auto-send magic link so the owner has a one-click way back to the dashboard
      sendMagicLink(true);
    } catch (err: unknown) {
      console.error('Error submitting:', err);
      setError('Er ging iets mis: ' + ((err instanceof Error && err.message) || 'probeer het opnieuw.'));
      setStep('details');
    } finally {
      setLoading(false);
    }
  };

  const sendMagicLink = useCallback(async (silent = false) => {
    if (!user?.email) return;
    setError('');
    setSendingMagicLink(true);
    try {
      const redirectUrl = `${window.location.origin}/owner`;
      const { error } = await supabase.auth.signInWithOtp({
        email: user.email,
        options: { emailRedirectTo: redirectUrl, shouldCreateUser: false },
      });
      if (error) throw error;
      setMagicLinkSent(true);
      if (!silent) toast.success('Toegangslink verstuurd. Check je inbox!');
    } catch (err: unknown) {
      if (!silent) setError('Kon link niet versturen: ' + ((err instanceof Error && err.message) || 'probeer het opnieuw.'));
    } finally {
      setSendingMagicLink(false);
    }
  }, [user?.email]);

  // ─── Auth Guards ───────────────────────────────────────────
  if (authLoading) {
    return (
      <PublicOwnerShell>
        <div className="narrow">
          <Box>
            <div className="pad stack" role="status">
              <Loader2 className="animate-spin" size={30} aria-hidden="true" />
              <p>Even laden...</p>
            </div>
          </Box>
        </div>
      </PublicOwnerShell>
    );
  }

  if (!user) {
    return (
      <PublicOwnerShell>
        <SEOHead title="Restaurant Toevoegen | Dishloopr" description="Log in om je restaurant toe te voegen aan Dishloopr." noindex />
        <div className="narrow">
          <Heading title="Meld je restaurant aan" sub="Vul je gegevens in. Je krijgt bericht na de beoordeling." />
          <Box>
            <div className="pad stack">
              <Store size={30} aria-hidden="true" />
              <h2>Log in om door te gaan</h2>
              <p>
                Maak een gratis account aan of log in om je restaurant toe te voegen. Na het toevoegen kun je eigenaarschap verifiëren.
              </p>
              <B kind="primary" onClick={() => navigate('/login?redirect=/add-restaurant')}>Inloggen of registreren</B>
            </div>
          </Box>
        </div>
      </PublicOwnerShell>
    );
  }

  // ─── Steps ─────────────────────────────────────────────────
  const stepLabels = ['Zoeken', 'Gegevens', 'Ingediend'];
  const stepIndex = step === 'search' || step === 'select' ? 0 : step === 'details' || step === 'submitting' ? 1 : 2;
  const set = (patch: Partial<FormData>) => setFormData(prev => ({ ...prev, ...patch }));
  const onSearch = (e: FormEvent) => { e.preventDefault(); handleSearch(); };
  const onSubmit = (e: FormEvent) => { e.preventDefault(); handleSubmit(); };
  const alert = error && <p role="alert" className="error">{error}</p>;

  return (
    <PublicOwnerShell>
      <SEOHead
        title="Restaurant Toevoegen | Dishloopr"
        description="Voeg je restaurant toe aan Dishloopr en bereik nieuwe gasten"
        noindex
      />

      {step === 'done' ? (
        <div className="narrow">
          <Box>
            <div className="pad stack">
              <CheckCircle2 size={30} aria-hidden="true" />
              <h1>Bedankt voor je aanmelding</h1>
              <p>Je restaurant is ingediend voor controle. We nemen binnen 24 tot 48 uur contact met je op.</p>
              <p role="status">
                {magicLinkSent
                  ? <>We hebben een toegangslink naar <b>{user.email}</b> gestuurd. Klik in de mail om direct in je dashboard te komen, zonder wachtwoord.</>
                  : 'We sturen je een toegangslink per e-mail zodat je later met één klik terug in je dashboard komt.'}
              </p>
              <B kind="primary" onClick={() => navigate('/owner')}>Naar mijn dashboard</B>
              <B i={sendingMagicLink ? undefined : Mail} onClick={() => sendMagicLink(false)} disabled={sendingMagicLink}>
                {sendingMagicLink ? <><Loader2 className="animate-spin" size={18} aria-hidden="true" />Versturen...</> : magicLinkSent ? 'Link opnieuw sturen' : 'Stuur toegangslink'}
              </B>
              {alert}
              <ToLink to="/voor-restaurants">Verder</ToLink>
            </div>
          </Box>
        </div>
      ) : (
        <div className="narrow">
          <button className="link" type="button" onClick={() => (step === 'details' && !loading ? setStep('search') : navigate('/voor-restaurants'))}>
            <ChevronLeft size={17} />
            {step === 'details' ? 'Terug naar zoeken' : 'Terug'}
          </button>
          <Heading title="Meld je restaurant aan" sub="Vul je gegevens in. Je krijgt bericht na de beoordeling." />
          <div className="steps">
            {stepLabels.map((l, k) => (
              <span key={l} className={k <= stepIndex ? 'current' : ''} aria-current={k === stepIndex ? 'step' : undefined}>
                <b>{k < stepIndex ? <Check size={14} /> : k + 1}</b>
                {l}
              </span>
            ))}
          </div>

          {(step === 'search' || step === 'select') && (
            <Box>
              <div className="pad stack">
                <h2>Zoek je restaurant</h2>
                <p>Typ de naam van je restaurant en we zoeken het op. Na het toevoegen kun je eigenaarschap verifiëren voor volledige toegang tot je dashboard.</p>
                <form className="stack" onSubmit={onSearch}>
                  <label className="field">
                    Restaurantnaam
                    <input value={searchName} onChange={e => setSearchName(e.target.value)} placeholder="Bijv. Restaurant De Gouden Lepel" required />
                  </label>
                  <label className="field">
                    Plaats (optioneel)
                    <input value={searchCity} onChange={e => setSearchCity(e.target.value)} placeholder="Bijv. Amsterdam" />
                  </label>
                  <B kind="primary" type="submit" i={searching ? undefined : Search} disabled={searching}>
                    {searching ? <><Loader2 className="animate-spin" size={18} aria-hidden="true" />Zoeken...</> : 'Restaurant zoeken'}
                  </B>
                </form>
                {hasSearched && !searching && (
                  <>
                    <div>
                      {searchResults.length > 0 && <p role="status">{searchResults.length === 1 ? '1 resultaat gevonden' : `${searchResults.length} resultaten gevonden`}. Kies je restaurant.</p>}
                      {searchResults.map(result => (
                        <button key={result.place_id} type="button" className="selectVenue" onClick={() => handleSelectResult(result)}>
                          <Photo small name={result.name} line={[result.address, result.phone, result.price_level ? '€'.repeat(result.price_level) : ''].filter(Boolean).join(' · ')} />
                          {result.is_local && <Tag>Staat al op Dishloopr</Tag>}
                          <ChevronRight />
                        </button>
                      ))}
                      {searchResults.length === 0 && <p className="mt" role="status">Geen restaurant gevonden. Je kunt het handmatig toevoegen.</p>}
                    </div>
                    <B i={FileEdit} onClick={handleManualEntry}>Handmatig invullen</B>
                  </>
                )}
                {alert}
              </div>
            </Box>
          )}

          {(step === 'details' || step === 'submitting') && (
            <Box>
              <form className="pad stack" onSubmit={onSubmit}>
                <h2>{isManualEntry ? 'Gegevens van je restaurant' : 'Controleer en vul aan'}</h2>
                {!isManualEntry && selectedResult ? (
                  <p><b>{selectedResult.name}</b> is voorgevuld. Controleer naam, adres, telefoon en website en pas ze aan waar nodig.</p>
                ) : (
                  <p>Vul de gegevens van je restaurant in.</p>
                )}
                <label className="field">
                  Restaurantnaam
                  <input value={formData.name} onChange={e => set({ name: e.target.value })} placeholder="Naam restaurant" required />
                </label>
                <label className="field">
                  Adres
                  <input value={formData.address} onChange={e => set({ address: e.target.value })} placeholder="Straatnaam 123, 1234 AB Amsterdam" autoComplete="street-address" required />
                </label>
                <div className="cols">
                  <label className="field">
                    Postcode
                    <input value={formData.postalCode} onChange={e => set({ postalCode: e.target.value })} placeholder="1234 AB" autoComplete="postal-code" />
                  </label>
                  <label className="field">
                    Plaats
                    <input value={formData.cityName} onChange={e => set({ cityName: e.target.value })} placeholder="Amsterdam" autoComplete="address-level2" required />
                  </label>
                </div>
                <div className="cols">
                  <label className="field">
                    Telefoonnummer
                    <input type="tel" value={formData.phone} onChange={e => set({ phone: e.target.value })} placeholder="+31 20 123 4567" />
                  </label>
                  <label className="field">
                    Website
                    <input type="url" value={formData.website} onChange={e => set({ website: e.target.value })} placeholder="https://..." />
                  </label>
                </div>
                <div className="field">
                  <span id="prijsniveau">Prijsniveau</span>
                  <div className="chips" role="group" aria-labelledby="prijsniveau">
                    {[1, 2, 3, 4].map(level => (
                      <B key={level} type="button" kind={formData.priceLevel === level ? 'picked' : ''} aria-pressed={formData.priceLevel === level}
                        aria-label={`Prijsniveau ${level} van 4`} onClick={() => set({ priceLevel: level })}>
                        {'€'.repeat(level)}
                      </B>
                    ))}
                  </div>
                </div>
                <div className="field">
                  <span id="keukens">Keuken</span>
                  <div className="chips" role="group" aria-labelledby="keukens">
                    {CUISINE_OPTIONS.map(cuisine => (
                      <B key={cuisine} type="button" kind={formData.cuisines.includes(cuisine) ? 'picked' : ''}
                        aria-pressed={formData.cuisines.includes(cuisine)} onClick={() => handleCuisineToggle(cuisine)}>
                        {cuisine}
                      </B>
                    ))}
                  </div>
                </div>
                <hr />
                <label className="field">
                  Bewijsstuk
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" multiple onChange={handleFileChange} />
                </label>
                <small>Maximaal 5 foto’s of pdf’s van 10 MB, zoals een KvK-uittreksel of ander bewijs dat je de eigenaar bent.</small>
                {proofFiles.map((file, index) => (
                  <div key={index} className="split">
                    <span className="grow" style={{ overflowWrap: 'anywhere' }}>{file.name}</span>
                    <Icon i={X} title={`Verwijder ${file.name}`} onClick={() => setProofFiles(prev => prev.filter((_, i) => i !== index))} />
                  </div>
                ))}
                <label className="field">
                  Aanvullende informatie (optioneel)
                  <textarea value={formData.notes} onChange={e => set({ notes: e.target.value })} rows={3}
                    placeholder="Bijv. speciale kenmerken, je rol in het restaurant" />
                </label>
                <small>Ons team beoordeelt je aanvraag binnen 24 tot 48 uur. Na goedkeuring krijg je toegang tot je dashboard.</small>
                <B type="submit" kind="primary" disabled={loading}>
                  {loading ? <><Loader2 className="animate-spin" size={18} aria-hidden="true" />Bezig met aanmelden...</> : 'Aanmelden'}
                </B>
                {alert}
              </form>
            </Box>
          )}
        </div>
      )}
    </PublicOwnerShell>
  );
}
