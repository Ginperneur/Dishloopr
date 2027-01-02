import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useEffect, useMemo, useCallback } from 'react';
import { 
  Star, 
  MapPin, 
  Phone, 
  Globe, 
  Clock, 
  Heart, 
  Navigation,
  Sparkles,
  Trophy,
  ChevronLeft,
  Instagram,
  Calendar
} from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { ReviewForm } from '@/components/reviews/ReviewForm';
import { ReviewList } from '@/components/reviews/ReviewList';
import { SmartSuggestions } from '@/components/ai/SmartSuggestions';
import { MenuSection } from '@/components/restaurant/MenuSection';
import { BusyIndicator } from '@/components/restaurant/BusyIndicator';
import { SustainabilityScore } from '@/components/restaurant/SustainabilityScore';
import { EventsSection } from '@/components/restaurant/EventsSection';
import { DealsSection } from '@/components/restaurant/DealsSection';
import { ReservationWidget } from '@/components/restaurant/ReservationWidget';
import { AlternativeRestaurants } from '@/components/routing/AlternativeRestaurants';
import { SocialShare } from '@/components/social/SocialShare';
import { OpeningHoursDisplay } from '@/components/restaurant/OpeningHoursDisplay';
import { ImageGallery } from '@/components/restaurant/ImageGallery';
import { ParkingSection } from '@/components/restaurant/ParkingSection';
import { FacilitiesSection } from '@/components/restaurant/FacilitiesSection';

import { RelatedLinks } from '@/components/restaurant/RelatedLinks';
import { SEOHead, createRestaurantSchema, createBreadcrumbSchema } from '@/components/seo/SEOHead';
import { useFavorites } from '@/hooks/useFavorites';
import { useReviews } from '@/hooks/useReviews';
import { useRestaurant } from '@/hooks/useRestaurant';
import { useRestaurantDescription } from '@/hooks/useRestaurantDescription';
import { badgeText, useRestaurantBadges } from '@/lib/paidPlacements';
import { useAIRecommendations } from '@/hooks/useAIRecommendations';
import { useAlternativeRestaurants, type RoutingReason } from '@/hooks/useAlternativeRestaurants';
import { isOpenNow } from '@/lib/openingHours';
import { useAuth } from '@/contexts/AuthContext';
import { useGeolocation } from '@/hooks/useGeolocation';
import { PRICE_LABELS_FULL, AMBIENCE_TAG_STYLES, AMBIENCE_TAG_I18N_KEYS, WEEK_DAYS } from '@/lib/constants';
import { tTaxonomy } from '@/lib/i18n/taxonomy';
import { TikTokIcon } from '@/components/icons/TikTokIcon';
import { useClickTracking } from '@/hooks/useClickTracking';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { RatingSummary } from '@/components/restaurant/RatingSummary';
import { OWN_REVIEW_THRESHOLD } from '@/lib/ratingDisplay';
import { trackRestaurantMetric } from '@/lib/restaurantMetrics';
import { sendAnalyticsEvent } from '@/lib/cookieConsent';
import { ReserveButton } from '@/components/restaurant/ReserveButton';
import { NATIVE_RESERVATIONS_ENABLED, useReservationOptions } from '@/hooks/useReservationOptions';
import { reservationMode } from '@/lib/reservationIntegration';
import { safeHttpUrl } from '@/lib/safeUrl';

export default function RestaurantPage() {
  const { slug } = useParams<{ slug: string }>();
  const claimLocation = useLocation();
  const claimNavigate = useNavigate();
  useEffect(() => {
    if (slug && new URLSearchParams(claimLocation.search).get('claim') === '1') {
      claimNavigate(`/claim/${slug}`, { replace: true });
    }
  }, [slug, claimLocation.search, claimNavigate]);
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const from = (location.state as { from?: unknown } | null)?.from;
  const searchReturnUrl = typeof from === 'string' && (from === '/search' || from.startsWith('/search?')) ? from : '/search';
  const handleBackToSearch = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (searchReturnUrl === '/search' || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(-1);
  };
  
  const { restaurant, loading: restaurantLoading, error } = useRestaurant(slug);
  const { data: description } = useRestaurantDescription(restaurant?.id, i18n.language);
  const { data: paidBadges = [] } = useRestaurantBadges(restaurant?.id);
  const { reviews, loading: reviewsLoading, submitting, submitReview, refetch } = useReviews(restaurant?.id);
  // The review QR code of the owner links to #review-form; the page renders after the URL, so scroll once it is there.
  useEffect(() => {
    if (location.hash !== '#review-form' || !restaurant) return;
    const t = setTimeout(() => document.getElementById('review-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
    return () => clearTimeout(t);
  }, [location.hash, restaurant]);
  const { isFavorite, toggleFavorite } = useFavorites();
  const { smartSuggestions, getSmartSuggestions } = useAIRecommendations();
  const { alternatives, loading: alternativesLoading, findAlternatives, trackClick: trackAlternativeClick } = useAlternativeRestaurants();
  const { latitude, longitude } = useGeolocation();
  const { user } = useAuth();
  const { trackClick: trackCTAClick, trackPageView } = useClickTracking(restaurant?.id);
  const { addItem: addRecentlyViewed } = useRecentlyViewed();

  // Track recently viewed
  useEffect(() => {
    if (restaurant) {
      addRecentlyViewed({
        slug: restaurant.slug,
        name: restaurant.name,
        image: restaurant.images?.[0] || undefined,
      });
    }
  }, [restaurant?.id]);

  // Determine if restaurant is currently open. null = unknown (no opening hours data).
  const isCurrentlyOpen = useMemo((): boolean | null => {
    if (!restaurant) return null;
    return isOpenNow((restaurant as any).opening_hours);
  }, [restaurant]);

  // Reason shown above the "alternatives" section — a real unavailability reason
  // when there is one, otherwise 'similar' so the section still appears as a
  // normal "you might also like" block on an open, available restaurant.
  const getUnavailabilityReason = useMemo((): RoutingReason | null => {
    if (!restaurant) return null;
    if (isCurrentlyOpen === false) return 'closed';
    if (restaurant.current_busy_level === 'very_busy') return 'busy';
    return 'similar';
  }, [restaurant, isCurrentlyOpen]);

  // Get smart suggestions when we have dishes
  useEffect(() => {
    if (restaurant?.dishes && restaurant.dishes.length > 0) {
      const primaryDish = restaurant.dishes[0].name;
      getSmartSuggestions(primaryDish);
    }
  }, [restaurant?.dishes, getSmartSuggestions]);

  // Find alternatives when restaurant is unavailable
  useEffect(() => {
    if (restaurant && getUnavailabilityReason) {
      findAlternatives({
        sourceRestaurantId: restaurant.id,
        reason: getUnavailabilityReason,
        cityId: restaurant.city_id,
        dishIds: restaurant.dishes?.map(d => d.id) || [],
        priceLevel: restaurant.price_level,
        cuisines: restaurant.cuisines || [],
        ambienceTags: restaurant.ambience_tags || [],
        userLat: latitude || undefined,
        userLng: longitude || undefined,
      });
    }
  }, [restaurant, getUnavailabilityReason, latitude, longitude, findAlternatives]);

  const stateContext = (location.state as { metricContext?: unknown } | null)?.metricContext;
  const metricContext = typeof stateContext === 'string' && stateContext ? stateContext : 'zoek';
  const { data: reservationOption } = useReservationOptions(restaurant?.id);
  // Phone and route links are counted once by the shared click observer.
  const trackCTA = (type: string) => {
    trackCTAClick(type as Parameters<typeof trackCTAClick>[0]);
    if (!restaurant || type === 'phone' || type === 'directions') return;
    const reserve = type.startsWith('reservation');
    trackRestaurantMetric(restaurant.id, reserve ? 'reserveren' : 'website', metricContext);
    sendAnalyticsEvent(reserve ? 'click_reserve' : 'click_website', { restaurant_slug: restaurant.slug });
  };

  // Track page view
  useEffect(() => {
    if (restaurant?.id) {
      trackPageView();
      trackRestaurantMetric(restaurant.id, 'bekeken', metricContext);
      sendAnalyticsEvent('view_restaurant', { restaurant_slug: restaurant.slug, city: restaurant.city?.name || '' });
    }
  }, [restaurant?.id, trackPageView]);

  const handleAlternativeClick = (targetId: string) => {
    if (restaurant && getUnavailabilityReason) {
      const dishId = restaurant.dishes?.[0]?.id;
      trackAlternativeClick(restaurant.id, targetId, dishId, getUnavailabilityReason);
    }
  };

  if (restaurantLoading) {
    return (
      <Layout>
        <div className="h-64 md:h-96 bg-muted animate-pulse" />
        <div className="container py-8">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (error || !restaurant) {
    return (
      <Layout>
        <SEOHead title={t('restaurant.notFound', 'Restaurant niet gevonden')} description={t('restaurant.notFound', 'Restaurant niet gevonden')} noindex nofollow />
        <div className="container py-16 text-center">
          <h1 className="text-2xl font-bold mb-4">{error || t('restaurant.notFound', 'Restaurant niet gevonden')}</h1>
          <Button asChild>
            <Link to={searchReturnUrl} onClick={handleBackToSearch}>{t('restaurant.backToSearch', 'Terug naar zoeken')}</Link>
          </Button>
        </div>
      </Layout>
    );
  }

  const openingHours = (restaurant.opening_hours || {}) as { [key: string]: string };
  const claimStatus = (restaurant as any).claim_status as string | null | undefined;
  const isRestaurantOwner = !!user && user.id === restaurant.claimed_by_owner_id;
  const canBeClaimed = claimStatus !== 'verified_owner' && claimStatus !== 'locked';
  const hasOwnPhotos = !!restaurant.images?.length && !!restaurant.images[0];
  const ownReviewCount = reviews.length;
  const ownAverage = ownReviewCount > 0 ? reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / ownReviewCount : 0;
  const hasOwnScore = ownReviewCount >= OWN_REVIEW_THRESHOLD && ownAverage > 0;

  // Generate SEO structured data
  const restaurantSchema = createRestaurantSchema({
    name: restaurant.name,
    description: `${restaurant.name} - ${restaurant.cuisines?.join(', ') || t('restaurant.metaTitleSuffix', 'Restaurant')} in ${restaurant.city?.name || t('restaurant.metaCityFallback', 'Nederland')}`,
    image: restaurant.images?.[0],
    address: restaurant.address,
    city: restaurant.city?.name || '',
    postalCode: restaurant.postal_code || '',
    phone: restaurant.phone || undefined,
    website: restaurant.website_url || undefined,
    cuisines: restaurant.cuisines || [],
    priceRange: '€'.repeat(restaurant.price_level),
    rating: hasOwnScore ? ownAverage : 0,
    reviewCount: hasOwnScore ? ownReviewCount : 0,
    geo: restaurant.geo_lat && restaurant.geo_lng ? {
      lat: Number(restaurant.geo_lat),
      lng: Number(restaurant.geo_lng)
    } : undefined,
    openingHours: openingHours,
    slug: restaurant.slug,
  });

  const breadcrumbSchema = createBreadcrumbSchema([
    { name: t('breadcrumb.home', 'Home'), url: 'https://dishloopr.com' },
    { name: t('breadcrumb.search', 'Zoeken'), url: 'https://dishloopr.com/search' },
    { name: restaurant.name, url: `https://dishloopr.com/restaurant/${restaurant.slug}` }
  ]);

  // Zenchef (official widget) wins over a plain reservation link once it is connected.
  const reservationKind = reservationMode({ option: reservationOption, zenchefId: restaurant.zenchef_id, reservationUrl: restaurant.reservation_url, nativeEnabled: NATIVE_RESERVATIONS_ENABLED });
  const hasDigitalReservation = reservationKind !== 'none';
  const hasReservation = hasDigitalReservation || !!restaurant.phone;
  const reserveButton = (className: string) => (
    <ReserveButton
      restaurantId={restaurant.id}
      restaurantName={restaurant.name}
      mode={reservationKind}
      zenchefId={reservationOption?.external_restaurant_id ?? restaurant.zenchef_id}
      lang={reservationOption?.lang}
      timezone={reservationOption?.timezone}
      reservationUrl={restaurant.reservation_url}
      metricContext={metricContext}
      onClickTrack={trackCTA}
      className={className}
    >
      <Calendar className="h-5 w-5" />
      {t('restaurant.reserve')}
    </ReserveButton>
  );
  const googleMapsUrl = restaurant.geo_lat && restaurant.geo_lng 
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(restaurant.name + ' ' + restaurant.address)}`
    : null;

  return (
    <Layout>
      <div data-restaurant-profile={restaurant.id} data-restaurant-slug={restaurant.slug} data-metric-context={metricContext}>
      <SEOHead
        title={`${restaurant.name} - ${restaurant.cuisines?.slice(0, 2).join(' & ') || t('restaurant.metaTitleSuffix', 'Restaurant')} | Dishloopr`}
        description={t('restaurant.metaDescription', 'Bekijk {{name}} in {{city}}. {{cuisines}}{{reviewSuffix}}.', {
          name: restaurant.name,
          city: restaurant.city?.name || t('restaurant.metaCityFallback', 'Nederland'),
          cuisines: restaurant.cuisines?.join(', ') || t('restaurant.metaCuisinesFallback', 'Heerlijk eten'),
          reviewSuffix: hasOwnScore
            ? t('restaurant.metaDescriptionReviews', ' met {{count}} reviews en een {{rating}} rating', { count: ownReviewCount, rating: ownAverage.toFixed(1) })
            : '',
        })}
        canonical={`https://dishloopr.com/restaurant/${restaurant.slug}`}
        ogType="website"
        ogImage={restaurant.images?.[0]}
        ogImageAlt={`${restaurant.name} restaurant`}
        keywords={[restaurant.name, ...(restaurant.cuisines || []), restaurant.city?.name || '', 'restaurant', 'reviews']}
        structuredData={{
          '@context': 'https://schema.org',
          '@graph': [restaurantSchema, breadcrumbSchema]
        }}
      />
      {/* Hero Image Gallery */}
      <div className="relative">
        <ImageGallery
          images={restaurant.images || []}
          restaurantName={restaurant.name}
          mood={{ seed: restaurant.id, cuisinePrimary: restaurant.cuisine_primary, cuisines: restaurant.cuisines }}
        />
        
        {/* Back Button */}
        <Link
          to={searchReturnUrl}
          onClick={handleBackToSearch}
          className="absolute top-4 left-4 z-10 p-2.5 rounded-full bg-background/90 backdrop-blur-sm shadow-lg hover:bg-background transition-colors border border-border/50"
          aria-label={t('common.back', 'Terug')}
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>

        {/* Paid places of this restaurant: each badge links to the page where it holds the place. */}
        {paidBadges.length > 0 && (
          <div className="absolute top-4 right-4 z-10 flex max-w-[70%] flex-col items-end gap-2">
            {paidBadges.slice(0, 2).map(b => (
              <Link key={b.page_slug} to={`/eten/${b.page_slug}`}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold shadow ${b.kind === 'topplek' ? 'bg-primary text-primary-foreground' : 'bg-background/95 text-foreground'}`}>
                {badgeText(b)}
              </Link>
            ))}
            {paidBadges.some(b => b.is_founding) && (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 shadow">Founding Partner</span>
            )}
          </div>
        )}
      </div>

      <div className={`container px-4 md:px-6 py-6 md:py-8 overflow-hidden ${hasReservation ? 'pb-28 lg:pb-8' : 'pb-16 lg:pb-8'}`}>
        <div className="grid lg:grid-cols-3 gap-6 md:gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6 md:space-y-8 min-w-0">
            {/* Header - Two column layout with info and opening hours */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="flex flex-col md:flex-row gap-4 md:gap-6">
                {/* Left: Restaurant Info */}
                <div className="flex-1 min-w-0">
                  <h1 className="text-2xl md:text-4xl font-bold mb-1 md:mb-2 truncate">
                    {restaurant.name}
                  </h1>
                  {canBeClaimed && (
                    <Link to={`/claim/${restaurant.slug}`} className="inline-flex items-center min-h-11 text-sm font-medium text-primary hover:underline">
                      Is dit jouw restaurant? Claim gratis
                    </Link>
                  )}

                  {restaurant.chain && (
                    <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground mb-1">
                      <span className="font-medium">{restaurant.chain.name}</span>
                      {typeof restaurant.chainLocationsCount === 'number' && (
                        <span>• {restaurant.chainLocationsCount} vestigingen</span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 md:gap-4 text-sm md:text-base text-muted-foreground mb-3">
                    <RatingSummary
                      size="md"
                      ownReviewCount={ownReviewCount}
                      ownAverage={ownAverage}
                    />
                    <span className="hidden md:inline">{PRICE_LABELS_FULL[restaurant.price_level]}</span>
                    <span className="md:hidden">{'€'.repeat(restaurant.price_level)}</span>
                  </div>

                  {/* Location */}
                  <div className="flex items-center gap-2 text-sm md:text-base text-muted-foreground mb-3 min-w-0">
                    <MapPin className="h-4 w-4 shrink-0" />
                    <span className="truncate block min-w-0">{(() => {
                      const cleaned = (restaurant.address || '').replace(/,?\s*(Nederland|Netherlands|NL|Belgi[eë]|Belgium|Deutschland|Germany|France|Frankrijk|Espa[ñn]a|Spain)\s*$/i, '').trim();
                      const cityName = restaurant.city?.name || '';
                      const hasCity = cityName && new RegExp(`\\b${cityName.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}\\b`, 'i').test(cleaned);
                      const postal = restaurant.postal_code ? ` ${restaurant.postal_code}` : '';
                      return hasCity ? cleaned : `${cleaned}${postal ? ',' + postal : ''}${cityName ? ' ' + cityName : ''}`;
                    })()}</span>
                  </div>

                  {/* Open Status & Busy Level */}
                  <div className="flex flex-wrap items-center gap-3 mb-3">
                    {isCurrentlyOpen !== null && (
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        {isCurrentlyOpen ? (
                          <Badge variant="secondary" className="bg-tag-family/10 text-tag-family text-xs">
                            {t('restaurant.openNow')}
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-destructive/10 text-destructive text-xs">
                            {t('restaurant.closed')}
                          </Badge>
                        )}
                      </div>
                    )}
                    {restaurant.current_busy_level && (
                      <BusyIndicator busyLevel={restaurant.current_busy_level} />
                    )}
                    {restaurant.sustainability_score && (
                      <SustainabilityScore score={restaurant.sustainability_score} compact />
                    )}
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5 md:gap-2 mb-4">
                    {restaurant.ambience_tags?.map((tag) => (
                      <span
                        key={tag}
                        className={`px-2 md:px-3 py-0.5 md:py-1 text-xs md:text-sm font-medium rounded-full ${
                          AMBIENCE_TAG_STYLES[tag] || 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {AMBIENCE_TAG_I18N_KEYS[tag] ? t(AMBIENCE_TAG_I18N_KEYS[tag]) : tag}
                      </span>
                    ))}
                    {(() => {
                      const isMeaningful = (v: unknown): v is string =>
                        typeof v === 'string' && v.trim() !== '' && !/^[-–—]+$/.test(v.trim());
                      const splitClean = (v: unknown): string[] =>
                        isMeaningful(v)
                          ? v.split(/[;|]/).map((s) => s.trim()).filter((s) => isMeaningful(s))
                          : [];
                      const existing = new Set(
                        (restaurant.ambience_tags || []).map((t) => t?.toLowerCase())
                      );
                      // Drop extras whose parts ("Traditioneel/Klassiek") repeat an existing tag
                      const ambienceExtras = splitClean((restaurant as any).ambience_clean).filter((v) => {
                        const parts = v.toLowerCase().split('/').map((p) => p.trim());
                        if (parts.some((p) => existing.has(p))) return false;
                        existing.add(v.toLowerCase());
                        return true;
                      });
                      const conceptChips = splitClean((restaurant as any).concept_clean)
                        .filter((v) => !existing.has(v.toLowerCase()));
                      const mealTypeChips = splitClean((restaurant as any).meal_types_clean);
                      const chipClass = 'px-2 md:px-3 py-0.5 md:py-1 text-xs md:text-sm font-medium rounded-full bg-muted text-muted-foreground capitalize';
                      return (
                        <>
                          {ambienceExtras.map((v) => (
                            <span key={`amb-${v}`} className={chipClass}>
                              {v}
                            </span>
                          ))}
                          {conceptChips.map((v) => (
                            <span key={`concept-${v}`} className={chipClass}>
                              {v}
                            </span>
                          ))}
                          {mealTypeChips.map((v) => (
                            <Badge key={`meal-${v}`} variant="outline" className="capitalize text-xs md:text-sm">
                              {v}
                            </Badge>
                          ))}
                        </>
                      );
                    })()}
                    {restaurant.cuisines?.map((cuisine) => (
                      <Badge key={cuisine} variant="outline" className="capitalize text-xs md:text-sm">
                        {tTaxonomy(t, 'cuisine', cuisine)}
                      </Badge>
                    ))}
                  </div>

                  {/* Action buttons: Favorites, Share, Socials, Website */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => toggleFavorite(restaurant.id)}
                      aria-label={isFavorite(restaurant.id) ? t('favorites.remove', 'Verwijder uit favorieten') : t('favorites.add', 'Toevoegen aan favorieten')}
                      className={`gap-2 ${isFavorite(restaurant.id) ? 'text-destructive border-destructive/30' : ''}`}
                    >
                      <Heart className={`h-4 w-4 ${isFavorite(restaurant.id) ? 'fill-current' : ''}`} />
                      <span className="">{isFavorite(restaurant.id) ? t('restaurant.saved', 'Opgeslagen') : t('restaurant.save', 'Opslaan')}</span>
                    </Button>
                    <SocialShare 
                      title={restaurant.name} 
                      description={t('restaurant.shareDescription', 'Bekijk {{name}} op Dishloopr', { name: restaurant.name })}
                      hashtags={['dishloopr', ...(restaurant.cuisines || [])]}
                      variant="icon"
                      className="h-8 w-8"
                      onShare={() => trackRestaurantMetric(restaurant.id, 'delen', metricContext)}
                    />
                    {safeHttpUrl(restaurant.website_url) && (
                      <Button variant="outline" size="sm" onClick={() => trackCTA('website')} asChild>
                        <a href={safeHttpUrl(restaurant.website_url)} target="_blank" rel="noopener noreferrer" className="gap-2">
                          <Globe className="h-4 w-4" />
                          <span className="">{t('restaurant.website', 'Website')}</span>
                        </a>
                      </Button>
                    )}
                    {safeHttpUrl(restaurant.instagram_url) && (
                      <Button variant="outline" size="icon" className="h-8 w-8" asChild>
                        <a href={safeHttpUrl(restaurant.instagram_url)} target="_blank" rel="noopener noreferrer" title="Instagram">
                          <Instagram className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                    {safeHttpUrl(restaurant.tiktok_url) && (
                      <Button variant="outline" size="icon" className="h-8 w-8" asChild>
                        <a href={safeHttpUrl(restaurant.tiktok_url)} target="_blank" rel="noopener noreferrer" aria-label="TikTok">
                          <TikTokIcon />
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Mobile-only: Contact, Opening Hours & Reservation */}
            <div className="lg:hidden space-y-3">
              {/* CTA Buttons */}
              <div className="grid grid-cols-2 gap-2">
                {hasDigitalReservation && reserveButton('col-span-2 bg-primary text-primary-foreground font-semibold text-base h-12')}
                {restaurant.phone && (
                  <Button variant="outline" size="default" onClick={() => trackCTA('phone')} asChild>
                    <a href={`tel:${restaurant.phone}`}>
                      <Phone className="h-4 w-4 mr-1.5" />
                      {t('openingHours.callNow')}
                    </a>
                  </Button>
                )}
                {restaurant.geo_lat && restaurant.geo_lng && (
                  <Button variant="outline" size="default" onClick={() => trackCTA('directions')} asChild>
                    <a 
                      href={`https://www.google.com/maps/dir/?api=1&destination=${restaurant.geo_lat},${restaurant.geo_lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Navigation className="h-4 w-4 mr-1.5" />
                      {t('restaurant.directions')}
                    </a>
                  </Button>
                )}
              </div>

              {/* Opening Hours Compact */}
              <OpeningHoursDisplay 
                openingHours={openingHours}
                className="w-full"
              />
            </div>

            {description && (
              <section aria-labelledby="restaurant-about">
                <h2 id="restaurant-about" className="text-lg font-semibold mb-2">{t('restaurant.about', 'Over {{name}}', { name: restaurant.name })}</h2>
                <p className="whitespace-pre-line text-muted-foreground">{description}</p>
              </section>
            )}

            <Separator />

            {/* Gerechten - unified section with filters */}
            <FacilitiesSection restaurant={restaurant} />

            <ParkingSection value={restaurant.parking_info} cityName={restaurant.city?.name} />

            <Separator />

            <MenuSection restaurantId={restaurant.id} />

            <Separator />

            {/* Alternative/similar restaurants — shown on every restaurant page now,
                not only when the restaurant is closed/busy (renders nothing if the
                hook hasn't found any matches yet). */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="space-y-6"
            >
              <AlternativeRestaurants
                alternatives={alternatives}
                loading={alternativesLoading}
                reason={getUnavailabilityReason || 'similar'}
                sourceRestaurantName={restaurant.name}
                onAlternativeClick={handleAlternativeClick}
              />
              {alternatives.length > 0 && <Separator />}
            </motion.div>

            {/* Deals Section */}
            <DealsSection restaurantId={restaurant.id} />

            {/* Events Section */}
            <EventsSection restaurantId={restaurant.id} />

            {/* Sustainability Score (full version) */}
            {restaurant.sustainability_score && (
              <>
                <Separator />
                <SustainabilityScore score={restaurant.sustainability_score} />
              </>
            )}

            <Separator />

            {/* Reviews */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <div className="mb-4 md:mb-6 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg md:text-xl font-bold">{t('reviews.title')}</h2>
                <Link to="/zo-werken-reviews" className="text-sm text-muted-foreground underline hover:text-foreground">{t('reviews.howItWorks', 'Zo werken reviews')}</Link>
              </div>
              
              <div className="space-y-6">
                {!reviewsLoading && !hasOwnScore && !isRestaurantOwner && (
                  <div className="rounded-lg border bg-muted/40 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                    <p className="font-medium">{t('rating.firstReviewCta', 'Ben je hier geweest? Schrijf de eerste Dishloopr-review')}</p>
                    <Button
                      className="min-h-[44px]"
                      onClick={() => document.getElementById('review-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    >
                      {t('rating.writeReview', 'Schrijf een review')}
                    </Button>
                  </div>
                )}
                <div id="review-form" className="scroll-mt-24">
                  {isRestaurantOwner ? (
                    <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
                      {t('reviews.ownRestaurant', 'Dit is je eigen restaurant, dus je kunt het niet beoordelen. Je kunt wel op reviews reageren of ze melden.')}
                    </p>
                  ) : <ReviewForm 
                    onSubmit={submitReview} 
                    submitting={submitting}
                    restaurantId={restaurant.id}
                    ambienceTags={restaurant.ambience_tags || []}
                    cuisines={restaurant.cuisines || []}
                  />}
                </div>
                <ReviewList
                  reviews={reviews}
                  loading={reviewsLoading}
                  isOwner={isRestaurantOwner}
                  onRefetch={refetch}
                  hideEmpty={!hasOwnScore}
                />
                <p className="text-xs text-muted-foreground text-center mt-3">
                  <Link to={`/feedback/${restaurant.id}`} className="underline hover:text-foreground">
                    {t('restaurant.privateFeedback', 'Liever privé feedback geven aan de eigenaar?')}
                  </Link>
                </p>
              </div>
            </motion.div>

            {canBeClaimed && (hasOwnPhotos ? (
              <div className="rounded-lg border bg-muted/40 p-5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                <div>
                  <p className="font-semibold">{t('restaurant.isYourRestaurant', 'Is dit jouw restaurant?')}</p>
                  <p className="text-sm text-muted-foreground">{t('restaurant.claimFreeManage', "Claim gratis en beheer je menu, openingstijden en foto's.")}</p>
                </div>
                <Button asChild><Link to={`/claim/${restaurant.slug}`}>{t('restaurant.claimFree', 'Claim gratis')}</Link></Button>
              </div>
            ) : (
              // The header shows a sfeerbeeld: invite the owner to replace it with real photos.
              <div className="rounded-lg border border-primary/25 bg-primary/5 p-5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                <div>
                  <p className="font-semibold">{t('restaurant.noOwnPhotosTitle', "Nog geen eigen foto's")}</p>
                  <p className="text-sm text-muted-foreground">{t('restaurant.noOwnPhotosText', 'Gasten zien nu een sfeerbeeld. Ben jij de eigenaar? Claim de pagina gratis en laat zien hoe het er bij jullie echt uitziet.')}</p>
                </div>
                <Button asChild><Link to={`/claim/${restaurant.slug}`}>{t('restaurant.addPhotosFree', "Voeg gratis foto's toe")}</Link></Button>
              </div>
            ))}

            {/* Related Internal Links for SEO */}
            <RelatedLinks
              restaurantName={restaurant.name}
              cityName={restaurant.city?.name}
              cityId={restaurant.city_id}
              citySlug={restaurant.city?.slug}
              cuisines={restaurant.cuisines || []}
              dishes={restaurant.dishes || []}
            />
          </div>

          {/* Sidebar */}
          <div className="hidden lg:block lg:col-span-1">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="sticky top-24 space-y-4"
            >
              {/* Reservation Widget */}
              <ReservationWidget 
                restaurantId={restaurant.id}
                option={reservationOption}
                metricContext={metricContext}
                zenchefId={restaurant.zenchef_id}
                reservationUrl={restaurant.reservation_url}
                restaurantName={restaurant.name}
                variant="full"
                phone={restaurant.phone}
                googleMapsUrl={googleMapsUrl}
                googlePlaceId={restaurant.google_place_id}
                onClickTrack={trackCTA}
              />

              {/* Website & Contact Card */}
              <div className="p-6 rounded-2xl border border-border bg-card">
                <div className="space-y-3">
                  {safeHttpUrl(restaurant.website_url) && (
                    <Button variant="outline" className="w-full" size="lg" onClick={() => trackCTA('website')} asChild>
                      <a href={safeHttpUrl(restaurant.website_url)} target="_blank" rel="noopener noreferrer">
                        <Globe className="h-4 w-4 mr-2" />
                        {t('restaurant.website')}
                      </a>
                    </Button>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    {restaurant.phone && (
                      <Button variant="outline" onClick={() => trackCTA('phone')} asChild>
                        <a href={`tel:${restaurant.phone}`}>
                          <Phone className="h-4 w-4 mr-2" />
                          {t('restaurant.call')}
                        </a>
                      </Button>
                    )}
                    {restaurant.geo_lat && restaurant.geo_lng && (
                      <Button variant="outline" onClick={() => trackCTA('directions')} asChild>
                        <a 
                          href={`https://www.google.com/maps/dir/?api=1&destination=${restaurant.geo_lat},${restaurant.geo_lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Navigation className="h-4 w-4 mr-2" />
                          {t('restaurant.directions')}
                        </a>
                      </Button>
                    )}
                  </div>

                  {/* Social Media Links */}
                  {(safeHttpUrl(restaurant.instagram_url) || safeHttpUrl(restaurant.tiktok_url)) && (
                    <div className="flex gap-2 pt-2 border-t border-border">
                      {safeHttpUrl(restaurant.instagram_url) && (
                        <Button variant="outline" size="icon" asChild className="flex-1">
                          <a href={safeHttpUrl(restaurant.instagram_url)} target="_blank" rel="noopener noreferrer" title="Instagram">
                            <Instagram className="h-4 w-4" />
                          </a>
                        </Button>
                      )}
                      {safeHttpUrl(restaurant.tiktok_url) && (
                        <Button variant="outline" size="icon" asChild className="flex-1">
                          <a href={safeHttpUrl(restaurant.tiktok_url)} target="_blank" rel="noopener noreferrer" aria-label="TikTok">
                            <TikTokIcon />
                          </a>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Opening Hours - Enhanced display with call & directions on mobile */}
              <OpeningHoursDisplay 
                openingHours={openingHours} 
                phone={restaurant.phone}
                geoLat={restaurant.geo_lat ? Number(restaurant.geo_lat) : undefined}
                geoLng={restaurant.geo_lng ? Number(restaurant.geo_lng) : undefined}
                restaurantName={restaurant.name}
              />

              {/* Smart AI Suggestions */}
              {restaurant.dishes && restaurant.dishes.length > 0 && smartSuggestions.length > 0 && (
                <SmartSuggestions 
                  currentDish={restaurant.dishes[0].name} 
                  suggestions={smartSuggestions} 
                />
              )}
            </motion.div>
          </div>
        </div>
      </div>

      {/* Sticky mobile reservation bar */}
      {hasReservation && (
        <div className="fixed left-0 right-0 z-40 lg:hidden bg-background/95 backdrop-blur border-t border-border p-3 safe-area-bottom" style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}>
          {hasDigitalReservation ? (
            reserveButton('w-full bg-primary text-primary-foreground font-semibold text-base h-12')
          ) : restaurant.phone ? (
            <Button className="w-full bg-primary text-primary-foreground font-semibold text-base h-12" size="lg" onClick={() => trackCTA('phone')} asChild>
              <a href={`tel:${restaurant.phone}`} className="gap-2">
                <Phone className="h-5 w-5" />
                {t('restaurant.callToReserve', 'Bel om te reserveren')}
              </a>
            </Button>
          ) : null}
        </div>
      )}
      <p className="container text-center text-xs text-muted-foreground py-6">
        {t('restaurant.areYouOwner', 'Ben je de eigenaar?')}{' '}
        <Link to={`/claim/${restaurant.slug}`} className="underline hover:text-foreground">{t('restaurant.claimShort', 'Claim')}</Link>{' '}{t('restaurant.or', 'of')}{' '}
        <Link to={`/voor-restaurants/afmelden?slug=${encodeURIComponent(restaurant.slug)}&naam=${encodeURIComponent(restaurant.name)}`} className="underline hover:text-foreground">{t('restaurant.editListing', 'laat dit aanpassen')}</Link>
      </p>
      </div>
    </Layout>
  );
}
