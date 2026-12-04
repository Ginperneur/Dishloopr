import { useQuery } from '@tanstack/react-query';
import { OWNER_PRO_PRICES } from '@/lib/proPricing';
import { appleProPrices, sellsProThroughApple } from '@/lib/applePro';

/**
 * Owner Pro price labels for the current platform. In the iOS app these are Apple's
 * prices (VAT included); on the web and Android the Stripe prices excluding VAT.
 */
export function useProPrices() {
  const apple = sellsProThroughApple();
  const { data, isPending } = useQuery({
    queryKey: ['apple-pro-prices'],
    queryFn: appleProPrices,
    enabled: apple,
    staleTime: 60 * 60 * 1000,
  });
  if (apple) {
    // No price means the App Store did not return the product (yet), e.g. before the
    // Paid Apps agreement is active. Say so instead of showing a bare "per maand".
    const missing = isPending ? 'Prijs laden' : 'Nu niet beschikbaar';
    return {
      monthly: data?.monthly ? `${data.monthly} per maand` : missing,
      yearly: data?.yearly ? `${data.yearly} per jaar` : missing,
      vatNote: data?.monthly || data?.yearly ? 'incl. btw' : '',
    };
  }
  return {
    monthly: `€${OWNER_PRO_PRICES.monthly.amount} per maand`,
    yearly: `€${OWNER_PRO_PRICES.yearly.amount} per jaar`,
    vatNote: 'excl. btw',
  };
}
