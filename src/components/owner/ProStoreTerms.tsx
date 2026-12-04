import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useOwnerProCheckout } from '@/hooks/useOwnerProCheckout';
import { sellsProThroughApple } from '@/lib/applePro';

/**
 * Subscription terms Apple requires next to an in-app subscription (guideline 3.1.2),
 * plus "Aankopen herstellen". Renders nothing outside the iOS app.
 */
export function ProStoreTerms() {
  const { restore, portalLoading } = useOwnerProCheckout();
  if (!sellsProThroughApple()) return null;
  return (
    <div className="space-y-2 text-xs text-muted-foreground">
      <p>
        Owner Pro is een abonnement van 1 maand of 1 jaar. De betaling loopt via je Apple ID en het abonnement
        verlengt automatisch, tenzij je het uiterlijk 24 uur voor het einde van de periode opzegt in de
        instellingen van je Apple ID.
      </p>
      <p>
        <Link to="/terms" className="underline">Voorwaarden</Link>
        {' · '}
        <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" className="underline">Gebruiksrechtovereenkomst (EULA)</a>
        {' · '}
        <Link to="/privacy" className="underline">Privacy</Link>
      </p>
      <Button type="button" variant="link" className="h-auto p-0 text-xs" disabled={portalLoading} onClick={restore}>
        Aankopen herstellen
      </Button>
    </div>
  );
}
