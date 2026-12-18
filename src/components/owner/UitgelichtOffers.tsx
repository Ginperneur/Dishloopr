import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { B, Box, Tag } from '@/components/eigenaar/ui';

interface Offer { page_slug: string; dish_name: string; position: number; total: number; searches_per_month: number; places_left: number }

/** "Aanbod per pagina" of the owner mockup: every dish page the restaurant is on, with its position and places left. */
export function UitgelichtOffers({ restaurantSlug, cityName }: { restaurantSlug: string; cityName?: string | null }) {
  const navigate = useNavigate();
  const { data: offers = [], isLoading, isError } = useQuery({
    queryKey: ['uitgelicht-offers', restaurantSlug],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)('uitgelicht_page_offers', { p_slug: restaurantSlug });
      if (error) throw error;
      return ((data ?? []) as Offer[]).sort((a, b) => b.searches_per_month - a.searches_per_month || a.position - b.position);
    },
  });
  const pick = (o: Offer) =>
    navigate(`/voor-restaurants/pakketten?slug=${encodeURIComponent(restaurantSlug)}&page=${encodeURIComponent(o.page_slug)}`);
  return (
    <Box title="Aanbod per pagina" extra={cityName ? <Tag>{cityName}</Tag> : undefined}>
      <div className="inner">
        <p>Je gewone positie blijft gelijk.</p>
        {isLoading ? <p role="status">Aanbod laden</p> : isError ? <p role="alert">Het aanbod kon niet worden geladen. Probeer het later opnieuw.</p> : !offers.length ? (
          <p>Je staat nog op geen gerechtpagina. Vul je menu aan, dan verschijnen hier je pagina's.</p>
        ) : offers.slice(0, 3).map(o => (
          <div className="place" key={o.page_slug}>
            <div className="split">
              <h3>{o.dish_name}{cityName ? ` in ${cityName}` : ''}</h3>
              <Tag t={o.places_left === 0 ? 'ochre' : 'green'}>{o.places_left === 0 ? 'Vol' : `${o.places_left} vrij`}</Tag>
            </div>
            <div className="split">
              <div>
                <b>Uitgelicht</b>
                <div className="paidLabel"><Tag t="warm">Betaald</Tag><Link className="link" to="/betaalde-plekken">Waarom zie ik dit?</Link></div>
              </div>
              <small>Nu #{o.position} van {o.total}</small>
            </div>
            <div className="actions">
              <B kind={o.places_left === 0 ? 'outline' : 'primary'} onClick={() => pick(o)}>{o.places_left === 0 ? 'Bieden' : 'Kies Uitgelicht'}</B>
              <B kind="plain" onClick={() => pick(o)}>Bied op Topplek</B>
            </div>
          </div>
        ))}
      </div>
    </Box>
  );
}
