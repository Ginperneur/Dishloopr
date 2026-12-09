import { useQuery } from '@tanstack/react-query';
import { OWNER_PRO_PRICES } from '@/lib/proPricing';
import { sellsProInApp, storeProPrices } from '@/lib/storePro';

/**
 * Owner Pro price labels for the current platform. In the apps these are the store's
 * prices (VAT included); on the web the Stripe prices excluding VAT.
 */
export function useProPrices() {
  const inApp = sellsProInApp();
  const { data, isPending } = useQuery({
    queryKey: ['store-pro-prices'],
    queryFn: storeProPrices,
    enabled: inApp,
    staleTime: 60 * 60 * 1000,
  });
  if (inApp) {
    // No price means the store did not return the product (yet), e.g. before the
    // Paid Apps agreement or the Play payments profile is active. Say so instead of showing a bare "per maand".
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
