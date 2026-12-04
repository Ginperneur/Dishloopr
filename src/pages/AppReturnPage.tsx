import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SEOHead } from '@/components/seo/SEOHead';
import { Button } from '@/components/ui/button';
import { APP_SCHEME } from '@/lib/native';

/**
 * Stripe returns here when the owner paid in the app (safeOrigin sends app checkouts to
 * /app/...). It hands the rest of the path back to the app via the custom URL scheme;
 * the buttons cover browsers that block the automatic switch.
 */
export default function AppReturnPage() {
  const { pathname, search } = useLocation();
  const route = pathname.replace(/^\/app(?=\/|$)/, '') || '/';
  const appUrl = `${APP_SCHEME}://${route.replace(/^\//, '')}${search}`;

  useEffect(() => {
    window.location.href = appUrl;
  }, [appUrl]);

  return (
    <div className="container max-w-md py-24 text-center space-y-6">
      <SEOHead title="Terug naar de app | Dishloopr" description="Ga terug naar de Dishloopr-app." noindex />
      <h1 className="text-2xl font-bold">Terug naar Dishloopr</h1>
      <p className="text-muted-foreground">Gaat de app niet vanzelf open? Tik dan hieronder.</p>
      <div className="flex flex-col gap-3">
        <Button asChild className="min-h-11"><a href={appUrl}>Open de app</a></Button>
        <Button asChild variant="outline" className="min-h-11"><Link to={`${route}${search}`}>Verder op de website</Link></Button>
      </div>
    </div>
  );
}
