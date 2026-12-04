import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Network } from '@capacitor/network';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { WifiOff } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { deepLinkToRoute, isNativeApp, pushEnabled } from '@/lib/native';
import { registerForPush } from '@/lib/nativePush';
import { onProTransaction, sellsProThroughApple, syncPro } from '@/lib/applePro';
import { useQueryClient } from '@tanstack/react-query';

/**
 * Native-only glue for the Capacitor app: deep links, Android back button,
 * status bar, splash, offline banner and push registration.
 * Renders nothing on the web.
 */
export function NativeBridge() {
  if (!isNativeApp()) return null;
  return <NativeBridgeInner />;
}

// The splash stays up (launchAutoHide: false) until the first page has rendered,
// so the app never flashes an empty WebView. The fallback keeps a failed chunk
// load from leaving the splash on screen forever.
const SPLASH_FALLBACK_MS = 8000;
let splashHidden = false;
function hideSplash() {
  if (splashHidden) return;
  splashHidden = true;
  SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
}

/**
 * Mount inside the router's Suspense boundary: it only mounts once the lazy
 * route chunk has loaded, and hides the splash after that first paint.
 */
export function NativeSplashGate() {
  useEffect(() => {
    if (!isNativeApp()) return;
    const frame = requestAnimationFrame(() => hideSplash());
    return () => cancelAnimationFrame(frame);
  }, []);
  return null;
}

function NativeBridgeInner() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [offline, setOffline] = useState(false);
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;

  // Status bar once the web app is up; splash fallback in case the first page never renders.
  useEffect(() => {
    const dark = document.documentElement.classList.contains('dark');
    StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
    const fallback = window.setTimeout(hideSplash, SPLASH_FALLBACK_MS);
    return () => window.clearTimeout(fallback);
  }, []);

  // Deep links (com.dishloopr.app://… and dishloopr.nl links) and Android back button.
  useEffect(() => {
    const subs = [
      CapApp.addListener('appUrlOpen', ({ url }) => {
        const route = deepLinkToRoute(url);
        if (route) navigate(route);
        // Back from Stripe (see openCheckout): close the in-app browser. Not supported on Android.
        Browser.close().catch(() => {});
      }),
      CapApp.addListener('backButton', ({ canGoBack }) => {
        if (canGoBack && pathRef.current !== '/') window.history.back();
        else CapApp.exitApp();
      }),
    ];
    return () => {
      subs.forEach((p) => p.then((s) => s.remove()).catch(() => {}));
    };
  }, [navigate]);

  // Offline banner.
  useEffect(() => {
    Network.getStatus().then((s) => setOffline(!s.connected)).catch(() => {});
    const sub = Network.addListener('networkStatusChange', (s) => setOffline(!s.connected));
    return () => {
      sub.then((s) => s.remove()).catch(() => {});
    };
  }, []);

  // Push (off until a sender exists, see pushEnabled): ask only once someone is
  // signed in, never on first launch.
  useEffect(() => {
    if (!user) return;
    if (!pushEnabled()) return;
    registerForPush(user.id).catch((err) => console.warn('[push] registration failed', err));
  }, [user]);

  // Owner Pro bought through Apple: on sign-in send the active App Store subscriptions to the
  // server (covers renewals the server missed), and keep listening while the app runs.
  const userId = user?.id;
  useEffect(() => {
    if (!userId || !sellsProThroughApple()) return;
    const refresh = () => queryClient.invalidateQueries({ queryKey: ['owner-tier'] });
    syncPro().then(refresh).catch((err) => console.warn('[pro] sync failed', err));
    const sub = onProTransaction(refresh);
    return () => { sub.then((s) => s.remove()).catch(() => {}); };
  }, [userId, queryClient]);

  if (!offline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-2 bg-destructive px-4 pb-2 text-sm font-medium text-destructive-foreground"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.5rem)' }}
    >
      <WifiOff className="h-4 w-4" aria-hidden="true" />
      Geen internetverbinding. Restaurants laden zodra je weer online bent.
    </div>
  );
}
