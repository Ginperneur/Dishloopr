import { useEffect, useMemo } from 'react';
import { sendAnalyticsEvent } from '@/lib/cookieConsent';
import { useSearchLogger } from '@/lib/searchLog';
import { useParams, Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronRight, MapPin, Search, Star } from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { SEOHead, createFAQSchema, createBreadcrumbSchema, createItemListSchema } from '@/components/seo/SEOHead';
import { DatabaseRestaurantCard } from '@/components/restaurant/DatabaseRestaurantCard';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useSeoLandingPage } from '@/hooks/useSeoLandingPage';
import { FACET_GROUPS, getFacet, matchesFacet, buildFacetFAQ } from '@/lib/dishCityFacets';
import { getHubDisplayName, getHubChipHeading, HUB_CHIP_CAP } from '@/lib/dishGroups';
import { isDutchLocale } from '@/lib/utils';
import NotFound from './NotFound';
import { trackPaidMetric, usePaidImpression, type PaidKind } from '@/lib/paidPlacements';
import { WhyPaidLink } from '@/components/paid/PaidLabel';
import { TopplekCard } from '@/components/paid/TopplekCard';

/** A paid card in the Uitgelicht block; counts impressions and clicks for the owner's report. */
function PaidCard({ restaurant, pageSlug, kind, founding }: { restaurant: { id: string }; pageSlug: string; kind: PaidKind; founding: boolean }) {
  const ref = usePaidImpression<HTMLDivElement>(restaurant.id, pageSlug, 'gerechtpagina');
  return (
    <div ref={ref} onClickCapture={() => trackPaidMetric(restaurant.id, pageSlug, 'gerechtpagina', 'klik')}>
      <DatabaseRestaurantCard restaurant={restaurant as any} paidKind={kind} paidFounding={founding} />
    </div>
  );
}

/** Native <details>: the answers stay in the HTML while closed, so crawlers and AI read them. */
function FaqList({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <div className="max-w-3xl">
      {items.map((faq, index) => (
        <details key={index} className="group border-b">
          <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-left font-medium hover:underline [&::-webkit-details-marker]:hidden">
            {faq.question}
            <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <p className="pb-4 text-sm text-muted-foreground">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}

export default function DishCityPage() {
  const { slug, facet: facetSlug } = useParams<{ slug: string; facet?: string }>();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const isNl = isDutchLocale(i18n.language);
  const { page, restaurants, placements, loading, resultsLoading, navigationLoading, error, redirectTo, isHub, groupMembers, parentHub } = useSeoLandingPage(slug);

  const activeFacet = getFacet(facetSlug);
  const isFacetRoute = !!facetSlug;
  // Unknown facet on the /:facet route → 404.
  const unknownFacet = isFacetRoute && !activeFacet;

  // Client-side filter of the strict canonical-matched restaurants.
  const visibleRestaurants = useMemo(() => {
    if (!activeFacet) return restaurants;
    return restaurants.filter(r => matchesFacet(r as any, activeFacet));
  }, [restaurants, activeFacet]);

  // Paid places sit in their own block above the list, so the ranked list (and restaurant_positions)
  // keeps its order. On a filter page they show only when they match the filter.
  const paid = useMemo(() => {
    const byId = new Map(visibleRestaurants.map(r => [r.id, r]));
    const list = placements.map(p => ({ ...p, restaurant: byId.get(p.restaurant_id) })).filter(p => p.restaurant);
    return { topplek: list.find(p => p.kind === 'topplek') ?? null, uitgelicht: list.filter(p => p.kind === 'uitgelicht') };
  }, [visibleRestaurants, placements]);

  // Count per facet (across meal + ambience + price) for chip rendering.
  const facetCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const group of FACET_GROUPS) {
      for (const f of group.facets) {
        let n = 0;
        for (const r of restaurants) if (matchesFacet(r as any, f)) n++;
        counts[f.slug] = n;
      }
    }
    return counts;
  }, [restaurants]);

  useSearchLogger({
    source: 'dish_page',
    query: page?.dish?.name ?? slug ?? '',
    city: page?.city?.name ?? null,
    filters: activeFacet ? { facet: facetSlug } : {},
    resultsCount: visibleRestaurants.length,
    ready: !loading && !resultsLoading && !error && !!page,
  });

  const dishReady = !loading && !resultsLoading && !error && !!page;
  useEffect(() => {
    if (dishReady) sendAnalyticsEvent('view_dish_page', { dish: page?.dish?.slug || slug || '', city: page?.city?.name || '', results_count: visibleRestaurants.length });
  }, [dishReady, page?.dish?.slug, page?.city?.name, slug, visibleRestaurants.length]);

  const hasQueryParams = location.search && location.search.length > 1;
  // Facet pages need >=3 matching restaurants to be indexable.
  // Below threshold OR any querystring → noindex + canonical to base slug.
  const belowIndexThreshold = isFacetRoute && visibleRestaurants.length < 3;
  // Base pages, landing (seo_landing_pages) or synthesized on the fly, follow the same ≥3 rule;
  // scripts/generate-sitemap.mjs leaves these pages out too.
  const baseBelowThreshold = !isFacetRoute && restaurants.length < 3;
  // The count rules only apply once the list is in. While it loads the page stays indexable: a
  // crawler that takes its snapshot early would otherwise record noindex for a full page.
  const noindex = !!error || unknownFacet || (!resultsLoading && (belowIndexThreshold || baseBelowThreshold)) || (isFacetRoute && hasQueryParams);

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  if (error === 'Page not found') {
    return <NotFound />;
  }

  if (unknownFacet) {
    return <NotFound />;
  }

  if (error === 'Failed to load page') {
    return <Layout><div className="container px-4 py-12"><p role="alert">{t('common.error')}</p>
      <Button onClick={() => window.location.reload()} className="mt-4">{t('common.retry', 'Opnieuw proberen')}</Button>
    </div></Layout>;
  }

  if (loading) {
    return (
      <Layout>
        <div className="container px-4 md:px-6 py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-1/3" />
            <div className="h-4 bg-muted rounded w-2/3" />
            <div className="h-4 bg-muted rounded w-1/2" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mt-8">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <SkeletonCard key={i} />
            ))}
          </div>
        </div>
      </Layout>
    );
  }

  if (!page) {
    return <NotFound />;
  }

  const breadcrumbs = [
    { name: 'Home', url: 'https://dishloopr.com/' },
    { name: 'Eten', url: 'https://dishloopr.com/eten' },
    ...(page.city ? [{ name: page.city.name, url: `https://dishloopr.com/search?city=${page.city.id}` }] : []),
    { name: page.h1_title, url: `https://dishloopr.com/eten/${page.slug}` },
    ...(activeFacet ? [{ name: activeFacet.label, url: `https://dishloopr.com/eten/${page.slug}/${activeFacet.slug}` }] : []),
  ];

  const restaurantItemList = !resultsLoading && visibleRestaurants.length > 0 ? createItemListSchema(
    visibleRestaurants.map((r, i) => ({
      name: r.name,
      url: `https://dishloopr.com/restaurant/${r.slug}`,
      position: i + 1,
    }))
  ) : null;

  // Facet-specific FAQ (shown on the page and, when indexable, in JSON-LD).
  const facetFAQ = (!resultsLoading && activeFacet && page.dish && page.city)
    ? buildFacetFAQ(page.dish.name, page.city.name, activeFacet, visibleRestaurants.length)
    : [];

  const structuredData = [
    createBreadcrumbSchema(breadcrumbs),
    ...((!activeFacet && page.faq_content.length > 0)
      ? [createFAQSchema(page.faq_content.map(faq => ({ question: faq.question, answer: faq.answer })))]
      : []
    ),
    // Only emit FAQ schema on indexable facet pages
    ...((activeFacet && !noindex && facetFAQ.length > 0)
      ? [createFAQSchema(facetFAQ)]
      : []
    ),
    ...(restaurantItemList ? [restaurantItemList] : []),
  ];

  const baseUrl = `https://dishloopr.com/eten/${page.slug}`;
  // Hub dishes render as a family (e.g. Biefstuk & Steak, Burgers).
  const hubDisplayName = isHub
    ? getHubDisplayName(page.dish?.slug, page.dish?.name)
    : page.dish?.name;
  const baseH1 = isHub && page.city && hubDisplayName
    ? `Beste ${hubDisplayName} in ${page.city.name}`
    : page.h1_title;
  const baseMetaTitle = isHub && page.city && hubDisplayName
    ? `Beste ${hubDisplayName} in ${page.city.name} | Dishloopr`
    : page.meta_title;
  const baseMetaDescription = isHub && page.city && hubDisplayName
    ? `Ontdek de beste restaurants voor ${hubDisplayName.toLowerCase()} in ${page.city.name}. Van klassieke cuts tot moderne bereidingen.`
    // The stored text opens with the count from the night it was written; show today's count.
    : resultsLoading ? page.meta_description
      : page.meta_description.replace(/^\d+ restaurants/, `${restaurants.length} restaurants`);
  const facetTitle = activeFacet && page.dish && page.city
    ? `${hubDisplayName || page.dish.name} ${activeFacet.titleModifier} in ${page.city.name}`
    : baseH1;
  const facetMetaTitle = activeFacet && page.dish && page.city
    ? `${hubDisplayName || page.dish.name} ${activeFacet.titleModifier} in ${page.city.name} | Dishloopr`
    : baseMetaTitle;
  const facetMetaDescription = activeFacet && page.dish && page.city
    ? `Ontdek restaurants voor ${(hubDisplayName || page.dish.name).toLowerCase()} ${activeFacet.titleModifier} in ${page.city.name}. Vergelijk, filter en vind jouw favoriet.`
    : baseMetaDescription;
  // Self-canonical only when the facet page qualifies for indexing.
  // Otherwise canonical points at the bare /eten/{dish}-{stad} page.
  const canonical = activeFacet && !noindex
    ? `${baseUrl}/${activeFacet.slug}`
    : baseUrl;

  return (
    <Layout>
      <SEOHead
        title={facetMetaTitle}
        description={facetMetaDescription}
        keywords={page.keywords || undefined}
        canonical={canonical}
        noindex={noindex}
        structuredData={structuredData}
      />
      <div hidden data-metric-context={page.dish?.slug || page.slug} />

      {/* Breadcrumb */}
      <div className="container px-4 md:px-6 pt-4">
        <nav aria-label="breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground overflow-x-auto whitespace-nowrap pb-2">
          <Link to="/" className="hover:text-foreground transition-colors">
            Home
          </Link>
          <ChevronRight className="h-4 w-4 flex-shrink-0" />
          <Link to="/eten" className="hover:text-foreground transition-colors">
            Eten
          </Link>
          {page.city && (
            <>
              <ChevronRight className="h-4 w-4 flex-shrink-0" />
              <Link 
                to={`/search?city=${page.city.id}`} 
                className="hover:text-foreground transition-colors"
              >
                {page.city.name}
              </Link>
            </>
          )}
          <ChevronRight className="h-4 w-4 flex-shrink-0" />
          {activeFacet ? (
            <>
              <Link
                to={`/eten/${page.slug}`}
                className="hover:text-foreground transition-colors"
              >
                {page.dish?.name}
              </Link>
              <ChevronRight className="h-4 w-4 flex-shrink-0" />
              <span className="text-foreground font-medium truncate">
                {activeFacet.label}
              </span>
            </>
          ) : (
            <span className="text-foreground font-medium truncate">
              {page.dish?.name}
            </span>
          )}
        </nav>
      </div>

      {/* Hero Section */}
      <section className="container px-4 md:px-6 py-8 md:py-12">
        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-4xl"
        >
          <div className="flex items-center gap-2 mb-4">
            {page.city && (
              <Badge variant="outline" className="gap-1">
                <MapPin className="h-3 w-3" />
                {page.city.name}
              </Badge>
            )}
            {page.dish && (
              <Badge variant="secondary">
                {hubDisplayName || page.dish.name}
              </Badge>
            )}
          </div>

          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight mb-4">
            {facetTitle}
          </h1>

          {!activeFacet && page.intro_text && (
            <p className="text-base md:text-lg text-muted-foreground leading-relaxed mb-5 line-clamp-2 md:line-clamp-none">
              {page.intro_text}
            </p>
          )}

          {/* Quick Search CTA */}
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to={`/search?dish=${page.dish?.name || ''}&city=${page.city?.id || ''}`}>
                <Search className="h-4 w-4 mr-2" />
                Zoek restaurants
              </Link>
            </Button>
            {page.city && (
              <Button variant="outline" size="lg" asChild>
                <Link to={`/search?city=${page.city.id}`}>
                  Alles in {page.city.name}
                </Link>
              </Button>
            )}
          </div>
        </motion.div>
      </section>

      {/* Parent hub link (member pages inside a dish_group) */}
      {!activeFacet && page.dish?.dish_group && navigationLoading && (
        <div className="container px-4 md:px-6 h-12"><div className="h-5 w-48 bg-muted animate-pulse rounded" /></div>
      )}
      {!activeFacet && parentHub && parentHub.slug && (
        <section className="container px-4 md:px-6 pb-2">
          <Link
            to={`/eten/${parentHub.slug}`}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Onderdeel van:{' '}
            <span className="font-medium text-foreground">
              {getHubDisplayName(parentHub.dishSlug, parentHub.name)}
            </span>
            {page.city && <> in {page.city.name}</>}
          </Link>
        </section>
      )}

      {/* Hub-only: variant chips — crawlable links to member canonical pages in this city (capped) */}
      {!activeFacet && isHub && groupMembers.length > 0 && (
        <section className="container px-4 md:px-6 pb-2">
          <p className="text-sm text-muted-foreground mb-2">
            {getHubChipHeading(page.dish?.slug)}
          </p>
          <div className="flex flex-wrap gap-2">
            {groupMembers.slice(0, HUB_CHIP_CAP).map(m => {
              const href = m.seoSlug
                ? `/eten/${m.seoSlug}`
                : `/search?dish=${encodeURIComponent(m.name)}${page.city ? `&city=${page.city.id}` : ''}`;
              return (
                <Link
                  key={m.slug}
                  to={href}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-sm rounded-full border border-border hover:bg-primary/10 transition-colors"
                >
                  {m.name}
                  {isNl && m.translation && (
                    <span className="text-xs text-muted-foreground font-normal">({m.translation})</span>
                  )}
                  <span className="text-xs opacity-70">({m.count})</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Facet filter chips — indexable filter URLs (programmatic SEO) */}
      <section className="container px-4 md:px-6 pb-2">
        {resultsLoading && <div className="h-36 bg-muted animate-pulse rounded" />}
        {FACET_GROUPS.map(group => {
          const items = group.facets.filter(f => (facetCounts[f.slug] || 0) > 0 || activeFacet?.slug === f.slug);
          if (items.length === 0) return null;
          return (
            <div key={group.kind} className="mb-3">
              <p className="text-sm text-muted-foreground mb-2">{group.heading}</p>
              <div className="flex flex-wrap gap-2">
                {activeFacet?.kind === group.kind && (
                  <Link
                    to={`/eten/${page.slug}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-sm rounded-full border border-border hover:bg-primary/10 transition-colors"
                  >
                    Alle
                  </Link>
                )}
                {items.map(f => {
                  const isActive = activeFacet?.slug === f.slug;
                  return (
                    <Link
                      key={f.slug}
                      to={`/eten/${page.slug}/${f.slug}`}
                      aria-current={isActive ? 'page' : undefined}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 text-sm rounded-full border transition-colors ${
                        isActive
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'border-border hover:bg-primary/10'
                      }`}
                    >
                      {f.label}
                      <span className="text-xs opacity-70">({facetCounts[f.slug] || 0})</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      {/* Restaurant Results */}
      <section className="container px-4 md:px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold">
            {resultsLoading ? t('common.loading') : visibleRestaurants.length > 0
              ? `${visibleRestaurants.length} restaurants gevonden`
              : 'Aanbevolen restaurants'
            }
          </h2>
          {visibleRestaurants.length > 0 && (
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              Gesorteerd op rating
            </div>
          )}
        </div>

        {!resultsLoading && paid.topplek?.restaurant && (
          <div className="mb-6">
            <TopplekCard restaurant={paid.topplek.restaurant as any} pageSlug={slug ?? ''} founding={paid.topplek.is_founding} />
          </div>
        )}

        {!resultsLoading && paid.uitgelicht.length > 0 && (
          <div className="mb-10 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">Uitgelicht</h2>
              <Badge variant="secondary">Betaald</Badge>
              <WhyPaidLink className="ml-auto" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {paid.uitgelicht.map(p => (
                <PaidCard key={p.restaurant_id} restaurant={p.restaurant!} pageSlug={slug ?? ''} kind="uitgelicht" founding={p.is_founding} />
              ))}
            </div>
          </div>
        )}

        {!resultsLoading && (paid.topplek || paid.uitgelicht.length > 0) && visibleRestaurants.length > 0 && (
          <div className="mb-4 flex items-baseline justify-between gap-3 border-t pt-6">
            <h2 className="text-xl font-bold">Alle restaurants</h2>
            <span className="text-sm text-muted-foreground">Op volgorde van beoordeling</span>
          </div>
        )}

        {resultsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => <SkeletonCard key={i} />)}
          </div>
        ) : visibleRestaurants.length > 0 ? (
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
          >
            {visibleRestaurants.map((restaurant, index) => (
              <motion.div
                key={restaurant.id}
                initial={index < 3 ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index * 0.05, 0.3) }}
              >
                <DatabaseRestaurantCard restaurant={restaurant as any} priority={index === 0} />
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <div className="text-center py-12 bg-muted/30 rounded-xl">
            <p className="text-muted-foreground mb-4">
              {activeFacet
                ? `Nog geen restaurants gevonden voor ${page.dish?.name} ${activeFacet.titleModifier} in ${page.city?.name || 'Nederland'}.`
                : 'Nog geen restaurants gevonden voor deze combinatie.'}
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              {activeFacet && (
                <Button asChild variant="outline">
                  <Link to={`/eten/${page.slug}`}>
                    Terug naar {page.dish?.name} in {page.city?.name}
                  </Link>
                </Button>
              )}
              <Button asChild>
                <Link to={`/search?city=${page.city?.id || ''}`}>
                  Bekijk alle restaurants in {page.city?.name || 'Nederland'}
                </Link>
              </Button>
            </div>
          </div>
        )}
      </section>

      {!activeFacet && page.extended_description && (
        <section className="container px-4 md:px-6 pb-4">
          <p className="max-w-3xl text-muted-foreground leading-relaxed">
            {page.extended_description}
          </p>
        </section>
      )}

      {/* FAQ Section */}
      {!activeFacet && page.faq_content.length > 0 && (
        <section className="container px-4 md:px-6 py-8 md:py-12">
          <h2 className="text-2xl font-bold mb-6">
            Veelgestelde vragen over {page.dish?.name?.toLowerCase()} in {page.city?.name}
          </h2>
          
          <FaqList items={page.faq_content} />
        </section>
      )}

      {/* Facet FAQ Section — always visible on facet pages, JSON-LD only when indexable */}
      {activeFacet && facetFAQ.length > 0 && (
        <section className="container px-4 md:px-6 py-8 md:py-12">
          <h2 className="text-2xl font-bold mb-6">
            Veelgestelde vragen over {page.dish?.name?.toLowerCase()} {activeFacet.titleModifier} in {page.city?.name}
          </h2>

          <FaqList items={facetFAQ} />
        </section>
      )}

      {/* Related Links (for internal linking / SEO) */}
      <section className="container px-4 md:px-6 py-8 border-t">
        <h3 className="font-semibold mb-4">Ontdek meer</h3>
        <div className="flex flex-wrap gap-2">
          {page.city && (
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/search?city=${page.city.id}`}>
                Alle restaurants in {page.city.name}
              </Link>
            </Button>
          )}
          {page.dish && (
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/search?dish=${page.dish.name}`}>
                {page.dish.name} in heel Nederland
              </Link>
            </Button>
          )}
          <Button variant="ghost" size="sm" asChild>
            <Link to="/collections">
              Bekijk collecties
            </Link>
          </Button>
        </div>
      </section>
    </Layout>
  );
}
