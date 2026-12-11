import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useCityPages } from '@/lib/paidPlacements';
import { setVisitorCity, useVisitorCity, useLocateVisitorCity, useOpenCityPickerListener } from '@/lib/visitorCity';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, MapPin, ChevronDown, UtensilsCrossed, Store, X, LocateFixed, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VoiceSearch } from '@/components/search/VoiceSearch';
import { supabase } from '@/integrations/supabase/client';
import { searchRestaurantsByName } from '@/lib/restaurantNameSearch';
import { useSearchHistory } from '@/hooks/useSearchHistory';
import { toTitleCase } from '@/lib/utils';
import { sortCities, filterCities } from '@/lib/cityOrder';
import type { Database } from '@/integrations/supabase/types';

type Dish = Database['public']['Tables']['dishes']['Row'];
type City = Database['public']['Tables']['cities']['Row'];
type Restaurant = Database['public']['Tables']['restaurants']['Row'];
// Narrow shape for the typeahead restaurant list — only what's actually rendered.
type RestaurantSuggestionRow = Pick<Restaurant, 'id' | 'name' | 'slug' | 'cuisine_primary' | 'cuisines'>;

interface SearchBarProps {
  onSearch?: (query: string, cityId: string) => void;
  variant?: 'hero' | 'compact';
  initialQuery?: string;
  initialCity?: string;
  /** Homepage: the city here is the visitor's city for the whole page (one picker, kept on the device). */
  followVisitorCity?: boolean;
}

function parseQueryToChips(query: string): string[] {
  return query.split(',').map(t => t.trim()).filter(t => t.length > 0);
}

function chipsToQuery(chips: string[]): string {
  return chips.join(', ');
}

interface DishSuggestion {
  canon: string;
  display_name: string;
  restaurant_count: number;
  match_type: string | null;
}

export function SearchBar({ 
  onSearch, 
  variant = 'hero',
  initialQuery = '',
  initialCity = 'all',
  followVisitorCity = false,
}: SearchBarProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { addSearch } = useSearchHistory();
  const [selectedDishes, setSelectedDishes] = useState<string[]>(() => 
    initialQuery ? parseQueryToChips(initialQuery) : []
  );
  const [query, setQuery] = useState(() => {
    // If initialQuery produces chips, clear the text input to avoid duplication
    const chips = initialQuery ? parseQueryToChips(initialQuery) : [];
    return chips.length > 0 ? '' : initialQuery;
  });
  // Direct page suggestions ("Pizza in Den Haag"): the chosen city, else the visitor's own city.
  const { city: visitorCity } = useVisitorCity();
  const [cityId, setCityId] = useState(() => (followVisitorCity ? visitorCity?.id ?? 'all' : initialCity));
  // On the homepage the bar shows the visitor's city, also when it is chosen elsewhere on the page.
  useEffect(() => { if (followVisitorCity) setCityId(visitorCity?.id ?? 'all'); }, [followVisitorCity, visitorCity?.id]);
  const pageCityId = cityId && cityId !== 'all' ? cityId : visitorCity?.id ?? null;
  const { data: cityPages = [] } = useCityPages(pageCityId);
  // Keep chips and city in step when the page rewrites its URL, e.g.
  // "biefstuk en garnalen in utrecht" → dish=biefstuk, garnalen & city=utrecht.
  useEffect(() => {
    const chips = parseQueryToChips(initialQuery);
    setSelectedDishes(prev => (chipsToQuery(prev) === chipsToQuery(chips) ? prev : chips));
  }, [initialQuery]);
  useEffect(() => { if (!followVisitorCity) setCityId(initialCity); }, [initialCity, followVisitorCity]);
  const [suggestions, setSuggestions] = useState<DishSuggestion[]>([]);
  const [restaurantSuggestions, setRestaurantSuggestions] = useState<RestaurantSuggestionRow[]>([]);
  const [cuisineSuggestions, setCuisineSuggestions] = useState<string[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [allRestaurants, setAllRestaurants] = useState<RestaurantSuggestionRow[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  // Typing in the city list filters it; cleared every time the list closes.
  const [cityQuery, setCityQuery] = useState('');
  useEffect(() => { if (!showCityDropdown) setCityQuery(''); }, [showCityDropdown]);
  const shownCities = useMemo(() => filterCities(cities, cityQuery), [cities, cityQuery]);
  const pageCityName = cities.find(c => c.id === pageCityId)?.name ?? visitorCity?.name ?? '';
  const pageSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2 || !pageCityName) return [];
    return cityPages.filter(p => p.subject.toLowerCase().startsWith(q) || (q.length >= 3 && p.subject.toLowerCase().includes(q))).slice(0, 3);
  }, [query, cityPages, pageCityName]);
  const pageLabel = (p: { page_kind: string; subject: string }) =>
    p.page_kind === 'ambience' ? `Romantisch uit eten in ${pageCityName}` : p.page_kind === 'cuisine' ? `${p.subject} eten in ${pageCityName}` : `${p.subject} in ${pageCityName}`;
  const openPage = (slug: string) => { setShowSuggestions(false); navigate(`/eten/${slug}`); };
  const inputRef = useRef<HTMLInputElement>(null);
  const suppressSuggestionsRef = useRef(false);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const cityButtonRef = useRef<HTMLButtonElement>(null);

  // Rotating placeholder hints — surface intent + examples (translated per locale)
  const placeholderHints = t('search.placeholderHints', { returnObjects: true }) as string[];
  const [hintIndex, setHintIndex] = useState(0);
  useEffect(() => {
    if (selectedDishes.length > 0 || query.length > 0) return;
    const id = setInterval(() => {
      setHintIndex((i) => (i + 1) % placeholderHints.length);
    }, 2800);
    return () => clearInterval(id);
  }, [selectedDishes.length, query.length]);

  // Fetch cities and restaurants on mount (dishes are searched server-side)
  useEffect(() => {
    const fetchData = async () => {
      const [citiesRes, restaurantsRes] = await Promise.all([
        supabase.from('cities').select('*').eq('is_active', true).order('name'),
        // Only id/name/slug/cuisines are ever read from this list (restaurant-name and
        // cuisine typeahead below) — selecting '*' was pulling images, opening_hours,
        // descriptions etc. for 500 rows on every page load for no reason.
        supabase
          .from('restaurants')
          .select('id, name, slug, cuisine_primary, cuisines')
          .eq('is_active', true)
          .order('rating', { ascending: false })
          .limit(500),
      ]);
      // The 7 largest cities first, then the rest alphabetically (src/lib/cityOrder.ts).
      setCities(sortCities(citiesRes.data || []));
      setAllRestaurants(restaurantsRes.data || []);
    };
    fetchData();
  }, []);




  // Debounced server-side dish search
  useEffect(() => {
    if (query.length < 2) {
      setSuggestions([]);
      setRestaurantSuggestions([]);
      setCuisineSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const requestedQuery = query;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const queryLower = query.toLowerCase();
      const selectedLower = selectedDishes.map(d => d.toLowerCase());

      const [{ data: suggestRows }, nameHits] = await Promise.all([
        supabase.rpc('search_suggest' as any, {
          p_query: query,
          p_city_id: cityId && cityId !== 'all' ? cityId : null,
        }),
        // Every restaurant by name (claimed first), not only the 500 best rated loaded on mount.
        searchRestaurantsByName(query, cityId, 20).catch(() => [] as RestaurantSuggestionRow[]),
      ]);
      // Ignore stale responses (user already picked a suggestion or kept typing)
      if (cancelled || suppressSuggestionsRef.current || inputRef.current?.value !== requestedQuery) return;
      const filteredDishes = ((suggestRows as DishSuggestion[]) || []).filter(
        (d) => !selectedLower.includes((d.display_name || '').toLowerCase())
      );
      setSuggestions(filteredDishes.slice(0, 8));

      const filteredRestaurants = nameHits;
      setRestaurantSuggestions(filteredRestaurants.slice(0, 5));
      // Cuisine suggestions: client-side from the known cuisine list of loaded restaurants
      const cuisineSet = new Map<string, string>();
      allRestaurants.forEach((r: any) => {
        [r.cuisine_primary, ...(r.cuisines || [])].forEach((c: string | null) => {
          if (!c) return;
          const key = c.toLowerCase().trim();
          if (key.includes(queryLower) && !cuisineSet.has(key)) {
            cuisineSet.set(key, c.charAt(0).toUpperCase() + c.slice(1));
          }
        });
      });
      const filteredCuisines = [...cuisineSet.values()].slice(0, 3);
      setCuisineSuggestions(filteredCuisines);

      setShowSuggestions(!suppressSuggestionsRef.current && (filteredDishes.length > 0 || filteredCuisines.length > 0 || filteredRestaurants.length > 0 || pageSuggestions.length > 0));
    }, 200);

    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, allRestaurants, selectedDishes, cityId, pageSuggestions.length]);

  // Close dropdowns on escape
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSuggestions(false);
        setShowCityDropdown(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const executeSearch = (dishes: string[]) => {
    const searchQuery = chipsToQuery(dishes);
    if (searchQuery) addSearch(searchQuery);
    inputRef.current?.blur();
    setShowSuggestions(false);
    setShowCityDropdown(false);
    // The last searched city becomes the visitor's city on the homepage.
    const searched = cities.find(c => c.id === cityId);
    if (searched) setVisitorCity({ id: searched.id, name: searched.name, slug: searched.slug });
    if (onSearch) {
      onSearch(searchQuery, cityId);
    } else {
      const params = new URLSearchParams();
      if (searchQuery) params.set('dish', searchQuery);
      if (cityId && cityId !== 'all') params.set('city', cityId);
      navigate(`/search?${params.toString()}`);
    }
  };

  const handleSearch = () => {
    // Add current input as a chip if non-empty
    const currentDishes = [...selectedDishes];
    if (query.trim() && !currentDishes.includes(query.trim().toLowerCase())) {
      currentDishes.push(query.trim());
      setSelectedDishes(currentDishes);
      setQuery('');
    }
    executeSearch(currentDishes.length > 0 ? currentDishes : query.trim() ? [query.trim()] : []);
  };

  const handleSuggestionClick = (value: string) => {
    const updatedDishes = [...selectedDishes];
    if (!updatedDishes.some(d => d.toLowerCase() === value.toLowerCase())) {
      updatedDishes.push(value);
    }
    setSelectedDishes(updatedDishes);
    setQuery('');
    suppressSuggestionsRef.current = true;
    setShowSuggestions(false);
    setSuggestions([]);
    setRestaurantSuggestions([]);
    setCuisineSuggestions([]);
    inputRef.current?.blur();
    // Picking a suggestion searches immediately; more dishes can be added on the results page.
    requestAnimationFrame(() => {
      executeSearch(updatedDishes);
    });
  };

  const removeDish = (dish: string) => {
    const updated = selectedDishes.filter(d => d !== dish);
    setSelectedDishes(updated);
    if (variant === 'compact') {
      executeSearch(updated);
    }
  };

  const handleRestaurantClick = (slug: string) => {
    inputRef.current?.blur();
    setShowSuggestions(false);
    setShowCityDropdown(false);
    navigate(`/restaurant/${slug}`);
  };

  const handleCitySelect = (id: string) => {
    setCityId(id);
    setShowCityDropdown(false);
    inputRef.current?.blur();
    if (followVisitorCity) {
      const c = cities.find(x => x.id === id);
      setVisitorCity(c ? { id: c.id, name: c.name, slug: c.slug } : null);
    }
  };

  // "Mijn locatie" (homepage only): the nearest city becomes the visitor's city.
  const { locate, loading: locating } = useLocateVisitorCity(useCallback(() => setShowCityDropdown(false), []));
  // "Andere stad" elsewhere on the homepage opens this picker.
  useOpenCityPickerListener(useCallback(() => {
    if (!followVisitorCity) return;
    searchBarRef.current?.scrollIntoView({ block: 'center' });
    requestAnimationFrame(() => setShowCityDropdown(true));
  }, [followVisitorCity]));
  const locationOption = (className: string) => followVisitorCity && (
    <button type="button" onClick={locate} disabled={locating} className={className}>
      {locating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LocateFixed className="h-4 w-4" aria-hidden="true" />}
      Mijn locatie
    </button>
  );

  const selectedCity = cities.find(c => c.id === cityId);
  const noCityLabel = followVisitorCity ? 'Kies je stad' : t('cities.all');
  const cityLabel = cityId === 'all' ? noCityLabel : selectedCity?.name || noCityLabel;

  const isHero = variant === 'hero';
  const hasSuggestions = suggestions.length > 0 || cuisineSuggestions.length > 0 || restaurantSuggestions.length > 0;

  // Calculate positions for fixed overlays so they never get clipped by parent containers
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0, maxHeight: 400 });
  const [cityDropdownPosition, setCityDropdownPosition] = useState({ top: 0, left: 0, width: 240, maxHeight: 400 });
  const searchBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateOverlayPositions = () => {
      if (showSuggestions && searchBarRef.current) {
        const rect = searchBarRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const spaceBelow = viewportHeight - rect.bottom - 24;
        const calculatedMaxHeight = Math.min(Math.max(spaceBelow, 200), 500);

        setDropdownPosition({
          top: rect.bottom + 8,
          left: rect.left,
          width: rect.width,
          maxHeight: calculatedMaxHeight,
        });
      }

      if (showCityDropdown && cityButtonRef.current) {
        const rect = cityButtonRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const viewportWidth = window.innerWidth;
        const preferredWidth = Math.max(rect.width, 240);
        const left = Math.max(16, Math.min(rect.right - preferredWidth, viewportWidth - preferredWidth - 16));
        const top = rect.bottom + 8;
        const maxHeight = Math.min(Math.max(viewportHeight - top - 24, 220), 420);

        setCityDropdownPosition({
          top,
          left,
          width: preferredWidth,
          maxHeight,
        });
      }
    };

    updateOverlayPositions();

    if (!showSuggestions && !showCityDropdown) return;

    window.addEventListener('resize', updateOverlayPositions);
    window.addEventListener('scroll', updateOverlayPositions, true);

    return () => {
      window.removeEventListener('resize', updateOverlayPositions);
      window.removeEventListener('scroll', updateOverlayPositions, true);
    };
  }, [showSuggestions, showCityDropdown]);

  return (
    <div ref={searchBarRef} className={`relative w-full ${isHero ? 'max-w-3xl mx-auto' : ''}`}>
      {/* Main search bar */}
      <motion.div
        initial={isHero ? { y: 20, opacity: 0 } : false}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.5 }}
        className={`flex items-center gap-1 md:gap-2 search-card rounded-2xl ${
          isHero ? 'p-1.5 md:p-3' : 'p-1.5'
        }`}
      >
        {/* Search Input with chips */}
        <div className="flex-1 relative flex items-center flex-wrap gap-1">
          <Search className={`absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground ${isHero ? 'h-5 w-5' : 'h-4 w-4'} z-10`} />
          <div className={`flex items-center flex-wrap gap-1 w-full ${isHero ? 'pl-12 pr-4 py-2' : 'pl-10 pr-3 py-1.5'}`}>
            {selectedDishes.map((dish) => (
              <span
                key={dish}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium shrink-0"
              >
                {toTitleCase(dish)}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeDish(dish);
                  }}
                  className="hover:text-destructive transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => { suppressSuggestionsRef.current = false; setQuery(e.target.value); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearch();
                if (e.key === 'Backspace' && !query && selectedDishes.length > 0) {
                  removeDish(selectedDishes[selectedDishes.length - 1]);
                }
              }}
              onFocus={() => {
                if (query.length >= 2 && hasSuggestions) {
                  setShowSuggestions(true);
                }
              }}
              placeholder={selectedDishes.length > 0 ? t('search.anotherDish', 'Nog een gerecht...') : placeholderHints[hintIndex]}
              className={`flex-1 min-w-[60px] bg-transparent border-0 outline-none placeholder:text-muted-foreground ${
                isHero 
                  ? 'py-1 text-sm md:text-lg' 
                  : 'py-1 text-sm'
              }`}
            />
          </div>
        </div>

        {/* Divider - only on desktop */}
        <div className={`h-8 w-px bg-border hidden md:block`} />

        {/* City Selector - Desktop only (inside search bar) */}
        <div className="relative hidden md:block z-50" data-city-dropdown>
          <button
            ref={cityButtonRef}
            onClick={() => setShowCityDropdown(!showCityDropdown)}
            className={`flex items-center gap-2 hover:bg-muted rounded-xl transition-colors ${
              isHero ? 'px-4 py-3' : 'px-3 py-2'
            }`}
          >
            <MapPin className={`text-muted-foreground ${isHero ? 'h-5 w-5' : 'h-4 w-4'}`} />
            <span className={`font-medium whitespace-nowrap ${isHero ? '' : 'text-sm'}`}>{cityLabel}</span>
            <ChevronDown className={`text-muted-foreground transition-transform ${showCityDropdown ? 'rotate-180' : ''} ${isHero ? 'h-4 w-4' : 'h-3 w-3'}`} />
          </button>

          {/* Desktop City Dropdown rendered via portal below to avoid clipping */}
        </div>

        {/* Voice Search */}
        {isHero && (
          <VoiceSearch 
            onResult={setQuery}
            onSearch={(text) => {
              setQuery(text);
              handleSuggestionClick(text);
            }}
          />
        )}

        {/* Search Button */}
        <Button
          onClick={handleSearch}
          size={isHero ? 'lg' : 'default'}
          className={`rounded-xl font-semibold shrink-0 ${
            isHero ? 'px-3 md:px-8 h-10 md:h-11' : 'px-4'
          }`}
        >
          <span className={isHero ? 'hidden md:inline' : 'hidden'}>
            {t('hero.searchButton')}
          </span>
          <Search className={`${isHero ? 'md:hidden' : ''} h-4 w-4`} />
        </Button>
      </motion.div>

      {/* City Selector - Mobile (below search bar) */}
      <motion.div
        initial={isHero ? { y: 20, opacity: 0 } : false}
        animate={{ y: 0, opacity: 1 }}
        transition={isHero ? { delay: 0.4, duration: 0.5 } : { duration: 0.2 }}
        className={`md:hidden ${isHero ? 'mt-3' : 'mt-2'}`}
      >
        <button
          onClick={() => setShowCityDropdown(!showCityDropdown)}
          className={`w-full flex items-center justify-center gap-2 rounded-xl border transition-colors ${
            showCityDropdown 
              ? 'bg-primary text-primary-foreground border-primary' 
              : 'bg-card hover:bg-muted border-border'
          } ${isHero ? 'px-4 py-3' : 'px-3 py-2'}`}
        >
          <MapPin className={`${showCityDropdown ? '' : 'text-muted-foreground'} ${isHero ? 'h-5 w-5' : 'h-4 w-4'}`} />
          <span className={`font-medium ${isHero ? '' : 'text-sm'}`}>{cityLabel}</span>
          <ChevronDown className={`${showCityDropdown ? '' : 'text-muted-foreground'} transition-transform ${showCityDropdown ? 'rotate-180' : ''} ${isHero ? 'h-4 w-4' : 'h-3.5 w-3.5'}`} />
        </button>
      </motion.div>

      {/* MOBILE + DESKTOP SUGGESTIONS — rendered via portal so they escape
          any parent stacking context (motion.div / transform / filter). */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
        {showSuggestions && hasSuggestions && (
          <>
            {/* Backdrop - both mobile and desktop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed left-0 right-0 bottom-0 z-[9998] md:bg-transparent bg-black/40"
              style={{ top: dropdownPosition.top }}
              onClick={() => setShowSuggestions(false)}
            />
            
            {/* Mobile Suggestions Panel */}
            <motion.div
              ref={suggestionsRef}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.15 }}
              className="fixed left-4 right-4 z-[9999] md:hidden rounded-2xl overflow-hidden"
              style={{
                backgroundColor: 'hsl(var(--background))',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
                border: '2px solid hsl(var(--border))',
                top: dropdownPosition.top,
                maxHeight: `min(45vh, ${Math.max(dropdownPosition.maxHeight, 220)}px)`,
              }}
              onMouseDown={(e) => e.preventDefault()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 bg-muted/50 border-b border-border">
                <span className="font-semibold text-sm">Suggesties</span>
                <button 
                  onClick={() => setShowSuggestions(false)}
                  className="p-1 hover:bg-muted rounded-lg transition-colors"
                >
                  <X className="h-5 w-5 text-muted-foreground" />
                </button>
              </div>
              
              {/* Content */}
              <div 
                className="overflow-y-auto overscroll-contain"
                style={{ 
                  maxHeight: 'calc(45vh - 52px)',
                  WebkitOverflowScrolling: 'touch'
                }}
              >
                {/* Straight to the page: "Pizza in Den Haag" */}
                {pageSuggestions.map(p => (
                  <button key={p.page_slug} type="button" onClick={() => openPage(p.page_slug)}
                    className="w-full px-4 py-4 text-left hover:bg-muted active:bg-muted transition-colors flex items-center gap-3 border-b border-border/30">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0"><Search className="h-5 w-5 text-primary" /></div>
                    <div className="min-w-0 flex-1">
                      <span className="font-medium text-base">{pageLabel(p)}</span>
                      <span className="text-sm text-muted-foreground ml-1">· {p.restaurant_count} restaurants</span>
                    </div>
                  </button>
                ))}
                {/* Dish suggestions */}
                {suggestions.length > 0 && (
                  <>
                    <div className="px-4 py-2.5 text-xs font-bold text-muted-foreground bg-muted/30 border-b border-border/50">
                      Gerechten
                    </div>
                    {suggestions.map((s) => (
                      <button
                        key={s.canon}
                        onClick={() => handleSuggestionClick(s.display_name)}
                        className="w-full px-4 py-4 text-left hover:bg-muted active:bg-muted transition-colors flex items-center gap-3 border-b border-border/30"
                      >
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <Search className="h-5 w-5 text-primary" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-base">{s.display_name}</span>
                          <span className="text-sm text-muted-foreground ml-1">· {s.restaurant_count} restaurants</span>
                        </div>
                      </button>
                    ))}
                  </>
                )}

                {/* Restaurant suggestions */}
                {restaurantSuggestions.length > 0 && (
                  <>
                    <div className="px-4 py-2.5 text-xs font-bold text-muted-foreground bg-muted/30 border-b border-border/50">
                      Restaurants
                    </div>
                    {restaurantSuggestions.map((restaurant) => (
                      <button
                        key={restaurant.id}
                        onClick={() => handleRestaurantClick(restaurant.slug)}
                        className="w-full px-4 py-4 text-left hover:bg-muted active:bg-muted transition-colors flex items-center gap-3 border-b border-border/30"
                      >
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <Store className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-medium text-base block">{toTitleCase(restaurant.name)}</span>
                          {restaurant.cuisines && restaurant.cuisines.length > 0 && (
                            <span className="text-sm text-muted-foreground">
                              {restaurant.cuisines.slice(0, 2).map(c => toTitleCase(c)).join(', ')}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </>
                )}

                {/* Cuisine suggestions */}
                {cuisineSuggestions.length > 0 && (
                  <>
                    <div className="px-4 py-2.5 text-xs font-bold text-muted-foreground bg-muted/30 border-b border-border/50">
                      Keukens
                    </div>
                    {cuisineSuggestions.map((cuisine) => (
                      <button
                        key={cuisine}
                        onClick={() => handleSuggestionClick(cuisine)}
                        className="w-full px-4 py-4 text-left hover:bg-muted active:bg-muted transition-colors flex items-center gap-3 border-b border-border/30 last:border-b-0"
                      >
                        <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
                          <UtensilsCrossed className="h-5 w-5 text-accent-foreground" />
                        </div>
                        <span className="font-medium text-base">{toTitleCase(cuisine)}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            </motion.div>

            {/* Desktop Suggestions (fixed position to avoid overflow clipping) */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.15 }}
              className="hidden md:block fixed rounded-xl overflow-hidden"
              style={{ 
                top: dropdownPosition.top,
                left: dropdownPosition.left,
                width: dropdownPosition.width,
                maxHeight: dropdownPosition.maxHeight,
                backgroundColor: 'hsl(var(--background))',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                border: '2px solid hsl(var(--border))',
                zIndex: 9999
              }}
              onWheel={(e) => e.stopPropagation()}
            >
              <div 
                className="overflow-y-auto overscroll-contain"
                style={{ maxHeight: dropdownPosition.maxHeight - 4 }}
                onWheel={(e) => e.stopPropagation()}
              >
                {pageSuggestions.map(p => (
                  <button key={p.page_slug} type="button" onClick={() => openPage(p.page_slug)}
                    className="w-full px-4 py-3 text-left hover:bg-muted transition-colors flex items-center gap-3">
                    <Search className="h-4 w-4 text-primary flex-shrink-0" />
                    <span className="font-medium">{pageLabel(p)}</span>
                    <span className="text-sm text-muted-foreground">· {p.restaurant_count}</span>
                  </button>
                ))}
                {/* Dish suggestions */}
                {suggestions.length > 0 && (
                  <>
                    <div className="px-4 py-2 text-xs font-bold text-muted-foreground bg-muted/50">
                      Gerechten
                    </div>
                    {suggestions.map((s) => (
                      <button
                        key={s.canon}
                        onClick={() => handleSuggestionClick(s.display_name)}
                        className="w-full px-4 py-3 text-left hover:bg-muted transition-colors flex items-center gap-3"
                      >
                        <Search className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <span className="font-medium">{s.display_name}</span>
                          <span className="text-sm text-muted-foreground ml-1">· {s.restaurant_count} restaurants</span>
                        </div>
                      </button>
                    ))}
                  </>
                )}

                {/* Restaurant suggestions */}
                {restaurantSuggestions.length > 0 && (
                  <>
                    <div className="px-4 py-2 text-xs font-bold text-muted-foreground bg-muted/50">
                      Restaurants
                    </div>
                    {restaurantSuggestions.map((restaurant) => (
                      <button
                        key={restaurant.id}
                        onClick={() => handleRestaurantClick(restaurant.slug)}
                        className="w-full px-4 py-3 text-left hover:bg-muted transition-colors flex items-center gap-3"
                      >
                        <Store className="h-4 w-4 text-muted-foreground" />
                        <div className="flex-1 min-w-0">
                          <span className="font-medium">{toTitleCase(restaurant.name)}</span>
                          {restaurant.cuisines && restaurant.cuisines.length > 0 && (
                            <span className="text-sm text-muted-foreground ml-2">
                              ({restaurant.cuisines.slice(0, 2).map(c => toTitleCase(c)).join(', ')})
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </>
                )}

                {/* Cuisine suggestions */}
                {cuisineSuggestions.length > 0 && (
                  <>
                    <div className="px-4 py-2 text-xs font-bold text-muted-foreground bg-muted/50">
                      Keukens
                    </div>
                    {cuisineSuggestions.map((cuisine) => (
                      <button
                        key={cuisine}
                        onClick={() => handleSuggestionClick(cuisine)}
                        className="w-full px-4 py-3 text-left hover:bg-muted transition-colors flex items-center gap-3"
                      >
                        <UtensilsCrossed className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{toTitleCase(cuisine)}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
        </AnimatePresence>,
        document.body
      )}

      {/* Mobile City Dropdown Overlay */}
      <AnimatePresence>
        {showCityDropdown && (
          <>
            {/* Backdrop - Mobile only */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 bg-black/40 z-[9998] md:hidden"
              onClick={() => setShowCityDropdown(false)}
            />
            
            {/* Mobile City Panel */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.2 }}
              className="fixed left-0 right-0 bottom-0 z-[9999] md:hidden rounded-t-2xl overflow-hidden"
              style={{ 
                backgroundColor: 'hsl(var(--background))',
                boxShadow: '0 -25px 50px -12px rgba(0, 0, 0, 0.4)',
                border: '2px solid hsl(var(--border))',
                borderBottom: 'none',
                maxHeight: '70vh',
                paddingBottom: 'env(safe-area-inset-bottom, 16px)'
              }}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 bg-muted/50 border-b border-border">
                <span className="font-semibold">Kies een stad</span>
                <button 
                  onClick={() => setShowCityDropdown(false)}
                  className="p-1 hover:bg-muted rounded-lg transition-colors"
                >
                  <X className="h-5 w-5 text-muted-foreground" />
                </button>
              </div>
              
              <div className="p-3 border-b border-border/50">
                <input
                  type="search"
                  value={cityQuery}
                  onChange={e => setCityQuery(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && shownCities[0]) { e.preventDefault(); handleCitySelect(shownCities[0].id); }
                    if (e.key === 'Escape') setShowCityDropdown(false);
                  }}
                  placeholder="Typ een stad"
                  aria-label="Zoek een stad"
                  
                  className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-base outline-none focus:border-primary"
                />
              </div>
              {/* Cities List */}
              <div 
                className="overflow-y-auto overscroll-contain"
                style={{ 
                  maxHeight: 'calc(60vh - 60px)',
                  WebkitOverflowScrolling: 'touch'
                }}
              >
                {locationOption('w-full px-4 py-4 text-left flex items-center gap-3 border-b border-border/30 font-semibold text-primary hover:bg-muted disabled:opacity-60')}
                <button
                  onClick={() => handleCitySelect('all')}
                  className={`w-full px-4 py-4 text-left flex items-center gap-3 transition-colors border-b border-border/30 ${
                    cityId === 'all' 
                      ? 'bg-primary/10' 
                      : 'hover:bg-muted active:bg-muted'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                    cityId === 'all' ? 'bg-primary text-primary-foreground' : 'bg-muted'
                  }`}>
                    <MapPin className="h-5 w-5" />
                  </div>
                  <span className={`font-medium text-base ${cityId === 'all' ? 'text-primary' : ''}`}>
                    {t('cities.all')}
                  </span>
                </button>
                {shownCities.length === 0 && (
                  <p className="px-4 py-4 text-sm text-muted-foreground">Geen stad gevonden voor "{cityQuery}"</p>
                )}
                {shownCities.map((city) => (
                  <button
                    key={city.id}
                    onClick={() => handleCitySelect(city.id)}
                    className={`w-full px-4 py-4 text-left flex items-center gap-3 transition-colors border-b border-border/30 last:border-b-0 ${
                      cityId === city.id 
                        ? 'bg-primary/10' 
                        : 'hover:bg-muted active:bg-muted'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      cityId === city.id ? 'bg-primary text-primary-foreground' : 'bg-muted'
                    }`}>
                      <MapPin className="h-5 w-5" />
                    </div>
                    <span className={`font-medium text-base ${cityId === city.id ? 'text-primary' : ''}`}>
                      {city.name}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Desktop backdrop for closing dropdowns */}
      {(showCityDropdown || showSuggestions) && (
        <div 
          className="fixed left-0 right-0 bottom-0 z-[9997] hidden md:block" 
          style={{ top: showCityDropdown ? cityDropdownPosition.top : dropdownPosition.top }}
          onClick={() => {
            setShowCityDropdown(false);
            setShowSuggestions(false);
          }}
        />
      )}

      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showCityDropdown && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.15 }}
              className="hidden md:block fixed rounded-xl overflow-hidden z-[9999]"
              style={{
                top: cityDropdownPosition.top,
                left: cityDropdownPosition.left,
                width: cityDropdownPosition.width,
                maxHeight: cityDropdownPosition.maxHeight,
                backgroundColor: 'hsl(var(--background))',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                border: '2px solid hsl(var(--border))',
              }}
            >
              <div className="p-3 border-b border-border/50">
                <input
                  type="search"
                  value={cityQuery}
                  onChange={e => setCityQuery(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && shownCities[0]) { e.preventDefault(); handleCitySelect(shownCities[0].id); }
                    if (e.key === 'Escape') setShowCityDropdown(false);
                  }}
                  placeholder="Typ een stad"
                  aria-label="Zoek een stad"
                  autoFocus
                  className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-base outline-none focus:border-primary"
                />
              </div>
              <div className="overflow-y-auto overscroll-contain" style={{ maxHeight: cityDropdownPosition.maxHeight - 72 }}>
                {locationOption('w-full px-4 py-3.5 text-left flex items-center gap-2 border-b border-border/50 font-semibold text-primary hover:bg-muted disabled:opacity-60')}
                <button
                  onClick={() => handleCitySelect('all')}
                  className={`w-full px-4 py-3.5 text-left hover:bg-muted active:bg-muted/80 transition-colors ${
                    cityId === 'all' ? 'bg-primary/10 text-primary font-semibold' : ''
                  }`}
                >
                  {t('cities.all')}
                </button>
                {shownCities.length === 0 && (
                  <p className="px-4 py-4 text-sm text-muted-foreground">Geen stad gevonden voor "{cityQuery}"</p>
                )}
                {shownCities.map((city) => (
                  <button
                    key={city.id}
                    onClick={() => handleCitySelect(city.id)}
                    className={`w-full px-4 py-3.5 text-left hover:bg-muted active:bg-muted/80 transition-colors ${
                      cityId === city.id ? 'bg-primary/10 text-primary font-semibold' : ''
                    }`}
                  >
                    {city.name}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
