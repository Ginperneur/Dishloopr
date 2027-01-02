import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { Instagram, Mail, ArrowRight } from 'lucide-react';
import { TikTokIcon } from '@/components/icons/TikTokIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import logoLight from '@/assets/dishloopr-logo-wordmark.png';
import logoDark from '@/assets/dishloopr-logo-wordmark-dark.png';
import { useContentAvailability } from '@/hooks/useContentAvailability';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/components/theme/ThemeProvider';
import { openCookieSettings, sendAnalyticsEvent } from '@/lib/cookieConsent';
import { useVisitorCity } from '@/lib/visitorCity';

export function Footer() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const logo = resolvedTheme === 'dark' ? logoDark : logoLight;
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [seoLinks, setSeoLinks] = useState<{ slug: string; label: string }[]>([]);
  const [cities, setCities] = useState<{ id: string; name: string }[]>([]);
  const [newsletterCityId, setNewsletterCityId] = useState<string>('all');
  // The newsletter follows the city the visitor chose on the site, until they pick another one here.
  const { city: visitorCity } = useVisitorCity();
  const [newsletterCityTouched, setNewsletterCityTouched] = useState(false);
  useEffect(() => {
    if (newsletterCityTouched) return;
    setNewsletterCityId(visitorCity && cities.some(c => c.id === visitorCity.id) ? visitorCity.id : 'all');
  }, [visitorCity, cities, newsletterCityTouched]);
  const { hasCollections, hasEvents } = useContentAvailability();

  useEffect(() => {
    async function fetchTopPages() {
      const { data } = await supabase
        .from('seo_landing_pages')
        .select('slug, h1_title')
        .eq('is_active', true)
        .limit(12);

      if (data) {
        setSeoLinks(data.map(p => ({ slug: p.slug, label: p.h1_title })));
      }
    }
    async function fetchCities() {
      const { data } = await supabase
        .from('cities')
        .select('id, name')
        .eq('is_active', true)
        .order('name');
      if (data) setCities(data);
    }
    fetchTopPages();
    fetchCities();
  }, []);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Loaded on submit so zod stays out of the startup bundle (the footer is on every page).
    const { newsletterEmailSchema } = await import('@/lib/validations');
    const parsed = newsletterEmailSchema.safeParse(email);
    if (!parsed.success) {
      setEmailError(t('footer.newsletterInvalid', 'Vul een geldig e-mailadres in.'));
      return;
    }
    setEmailError(null);
    setIsLoading(true);
    const { error } = await supabase
      .from('newsletter_subscribers')
      .insert({
        email: parsed.data,
        user_id: user?.id ?? null,
        city_id: newsletterCityId === 'all' ? null : newsletterCityId,
      });
    if (!error) {
      sendAnalyticsEvent('newsletter_signup');
      toast.success(t('footer.newsletterOk', 'Gelukt! Je staat op de lijst.'));
      setEmail('');
    } else if (error.code === '23505') {
      toast.success(t('footer.newsletterExists', 'Je staat al op de lijst.'));
      setEmail('');
    } else {
      toast.error(t('footer.newsletterError', 'Er ging iets mis. Probeer het opnieuw.'));
    }
    setIsLoading(false);
  };

  return (
    <footer className="border-t border-border bg-muted/30 w-full">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-16">
        {/* Newsletter Section */}
        <div className="mb-10 md:mb-14 pb-8 md:pb-10 border-b border-border">
          <div className="max-w-xl mx-auto text-center">
            <h3 className="text-lg md:text-xl font-bold mb-2">
              {t('footer.newsletterTitle', 'Blijf op de hoogte')}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {t('footer.newsletterSubtitle', 'Ontvang wekelijks de beste restaurant tips en nieuwe gerechten in je inbox.')}
            </p>
            <form onSubmit={handleNewsletterSubmit} method="post" noValidate className="max-w-md mx-auto">
              <div className="flex gap-2">
                <Input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder={t('footer.emailPlaceholder', 'Je e-mailadres')}
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); if (emailError) setEmailError(null); }}
                  className="flex-1"
                  aria-invalid={!!emailError}
                  aria-describedby={emailError ? 'newsletter-error' : undefined}
                />
                <Button type="submit" disabled={isLoading} className="gap-1">
                  {isLoading ? '...' : t('footer.subscribe', 'Aanmelden')}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
              {emailError && (
                <p id="newsletter-error" role="alert" className="mt-2 text-sm text-destructive text-left">{emailError}</p>
              )}
              {cities.length > 0 && (
                <div className="mt-2 flex items-center justify-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {t('footer.newsletterScope', 'Alleen updates voor:')}
                  </span>
                  <Select value={newsletterCityId} onValueChange={v => { setNewsletterCityTouched(true); setNewsletterCityId(v); }}>
                    <SelectTrigger className="h-8 w-auto text-xs border-none bg-transparent shadow-none gap-1 px-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('footer.newsletterScopeAll', 'Heel Nederland')}</SelectItem>
                      {cities.map(c => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </form>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-6 md:gap-8">
          {/* Brand */}
          <div className="col-span-2 md:col-span-2">
            <Link to="/" className="flex items-center gap-2 mb-3 md:mb-4">
              <img src={logo} alt="Dishloopr" className="h-8 md:h-10 w-auto" />
            </Link>
            <p className="text-xs md:text-sm text-muted-foreground leading-relaxed mb-4 max-w-xs">
              {t('hero.subtitle')}
            </p>
            
            {/* Social Links */}
            <div className="flex gap-3">
              <a 
                href="https://instagram.com/dishloopr" 
                target="_blank" 
                rel="noopener noreferrer"
                className="p-2 rounded-full bg-muted hover:bg-primary hover:text-primary-foreground transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a 
                href="https://tiktok.com/@dishloopr" 
                target="_blank" 
                rel="noopener noreferrer"
                className="p-2 rounded-full bg-muted hover:bg-primary hover:text-primary-foreground transition-colors"
                aria-label="TikTok"
              >
                <TikTokIcon />
              </a>
              <a 
                href="mailto:info@dishloopr.com" 
                className="p-2 rounded-full bg-muted hover:bg-primary hover:text-primary-foreground transition-colors"
                aria-label="Email"
              >
                <Mail className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-semibold mb-3 md:mb-4 text-sm md:text-base">{t('footer.brand', 'Dishloopr')}</h4>
            <ul className="space-y-2 text-xs md:text-sm text-muted-foreground">
              <li><Link to="/search" className="hover:text-foreground transition-colors">{t('nav.discover')}</Link></li>
              {hasCollections && (
                <li><Link to="/collections" className="hover:text-foreground transition-colors">{t('footer.collections', 'Collecties')}</Link></li>
              )}
              {hasEvents && (
                <li><Link to="/evenementen" className="hover:text-foreground transition-colors">{t('nav.events', 'Events')}</Link></li>
              )}
              <li><Link to="/about" className="hover:text-foreground transition-colors">{t('footer.about')}</Link></li>
              <li><Link to="/contact" className="hover:text-foreground transition-colors">{t('footer.contact')}</Link></li>
              <li><Link to="/suggest-restaurant" className="hover:text-foreground transition-colors">{t('footer.suggestRestaurant', 'Stel een restaurant voor')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-3 md:mb-4 text-sm md:text-base">{t('footer.forRestaurants')}</h4>
            <ul className="space-y-2 text-xs md:text-sm text-muted-foreground">
              <li><Link to="/voor-restaurants" className="hover:text-foreground transition-colors">{t('footer.howItWorks')}</Link></li>
              <li><Link to="/claim" className="hover:text-foreground transition-colors">{t('footer.claimRestaurant')}</Link></li>
              <li><Link to="/voor-restaurants/pakketten" className="hover:text-foreground transition-colors">{t('footer.packages', 'Pakketten')}</Link></li>
              <li><Link to="/dashboard" className="hover:text-foreground transition-colors">{t('nav.dashboard')}</Link></li>
            </ul>

            <h4 className="font-semibold mt-5 mb-3 text-sm md:text-base">{t('footer.legal', 'Juridisch')}</h4>
            <ul className="space-y-2 text-xs md:text-sm text-muted-foreground">
              <li><Link to="/terms" className="hover:text-foreground transition-colors">{t('footer.terms')}</Link></li>
              <li><Link to="/zo-werken-reviews" className="hover:text-foreground transition-colors">{t('reviews.howItWorks', 'Zo werken reviews')}</Link></li>
              <li><Link to="/privacy" className="hover:text-foreground transition-colors">{t('footer.privacy')}</Link></li>
              <li><Button variant="link" onClick={openCookieSettings} className="h-auto p-0 text-xs md:text-sm text-muted-foreground hover:text-foreground font-normal">{t('footer.cookieSettings', 'Cookie-instellingen')}</Button></li>
              <li><Link to="/voor-restaurants/afmelden" className="hover:text-foreground transition-colors">{t('footer.editOrRemoveRestaurant', 'Restaurant aanpassen of verwijderen')}</Link></li>
            </ul>
          </div>

          {/* Steden — expanded for SEO crawl paths */}
          <div>
            <h4 className="font-semibold mb-3 md:mb-4 text-sm md:text-base">{t('footer.cities', 'Steden')}</h4>
            <ul className="space-y-2 text-xs md:text-sm text-muted-foreground">
              <li><Link to="/steden" className="hover:text-foreground transition-colors font-medium">{t('footer.allCities', 'Alle steden')}</Link></li>
              <li><Link to="/steden/amsterdam" className="hover:text-foreground transition-colors">Amsterdam</Link></li>
              <li><Link to="/steden/rotterdam" className="hover:text-foreground transition-colors">Rotterdam</Link></li>
              <li><Link to="/steden/den-haag" className="hover:text-foreground transition-colors">Den Haag</Link></li>
              <li><Link to="/steden/utrecht" className="hover:text-foreground transition-colors">Utrecht</Link></li>
              <li><Link to="/steden/groningen" className="hover:text-foreground transition-colors">Groningen</Link></li>
              <li><Link to="/steden/eindhoven" className="hover:text-foreground transition-colors">Eindhoven</Link></li>
            </ul>

            <h4 className="font-semibold mt-5 mb-3 text-sm md:text-base">{t('footer.popularDishes', 'Populaire gerechten')}</h4>
            <ul className="space-y-2 text-xs md:text-sm text-muted-foreground">
              <li><Link to="/eten" className="hover:text-foreground transition-colors font-medium">{t('home.allDishes', 'Alle gerechten')}</Link></li>
              <li><Link to="/eten/gerecht/sushi" className="hover:text-foreground transition-colors">Sushi</Link></li>
              <li><Link to="/eten/gerecht/ramen" className="hover:text-foreground transition-colors">Ramen</Link></li>
              <li><Link to="/eten/gerecht/pizza" className="hover:text-foreground transition-colors">Pizza</Link></li>
              <li><Link to="/eten/gerecht/burger" className="hover:text-foreground transition-colors">Burgers</Link></li>
            </ul>
          </div>
        </div>

        {/* SEO Links Section */}
        {seoLinks.length > 0 && (
          <div className="mt-8 md:mt-10 pt-6 md:pt-8 border-t border-border">
            <h4 className="font-semibold mb-3 text-sm md:text-base">{t('footer.popularDishes', 'Populaire gerechten per stad')}</h4>
            <div className="flex flex-wrap gap-2">
              {seoLinks.map(link => (
                <Link
                  key={link.slug}
                  to={`/eten/${link.slug}`}
                  className="text-xs px-2.5 py-1 rounded-full border border-border text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-border mt-8 md:mt-10 pt-6 md:pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs md:text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} Dishloopr. {t('footer.allRights', 'Alle rechten voorbehouden.')}</p>
          <p className="text-center md:text-right">
            🇳🇱 {t('footer.madeIn', 'Gemaakt in Nederland')}
            <span> · Ayanne Investments B.V. · KvK 82000611</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
