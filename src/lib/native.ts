import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/** Public web origin. In the native app `window.location.origin` is capacitor://localhost or https://localhost. */
export const WEB_ORIGIN = 'https://dishloopr.nl';

/** Custom URL scheme registered in Info.plist and AndroidManifest.xml. */
export const APP_SCHEME = 'com.dishloopr.app';

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

export const nativePlatform = (): 'ios' | 'android' | 'web' =>
  Capacitor.getPlatform() as 'ios' | 'android' | 'web';

/**
 * Push stays off until there is something that sends notifications (APNs key and
 * the iOS push entitlement, Firebase for Android, and a send function). Until then
 * the app never asks for permission. Turn it on per platform at build time with
 * VITE_IOS_PUSH_ENABLED=true / VITE_ANDROID_PUSH_ENABLED=true.
 */
export const pushEnabled = (): boolean => {
  const platform = nativePlatform();
  if (platform === 'ios') return import.meta.env.VITE_IOS_PUSH_ENABLED === 'true';
  if (platform === 'android') return import.meta.env.VITE_ANDROID_PUSH_ENABLED === 'true';
  return false;
};

/**
 * Store rules: only Owner Pro is sold in the native apps (through Apple or Google, see storePro.ts).
 * Every other package is bought on the website, and the app shows no buy buttons, prices or
 * links for them; it only shows what an owner already has.
 */
export const sellsWebPackages = (): boolean => !isNativeApp();

/**
 * Origin to put in links that leave the device (auth e-mails, shares).
 * Those links must open a real web page, never the app's local origin.
 */
export const publicOrigin = (): string => (isNativeApp() ? WEB_ORIGIN : window.location.origin);

/**
 * Open a Stripe Checkout or billing-portal URL. On the web: this tab, or a new tab.
 * In the app: the in-app browser (SFSafariViewController / Custom Tabs). Stripe then
 * returns via https://dishloopr.com/app/... (safeOrigin), which hands the route back to
 * the app; NativeBridge navigates there and closes the browser. When the browser closes
 * (also when the owner just taps Done) the app reloads, so no button stays busy and the
 * dashboard shows the new purchase.
 */
export async function openCheckout(url: string, newTab = false): Promise<void> {
  if (!isNativeApp()) {
    if (newTab) window.open(url, '_blank', 'noopener,noreferrer');
    else window.location.href = url;
    return;
  }
  const sub = await Browser.addListener('browserFinished', () => {
    void sub.remove();
    // ponytail: fixed delay so an Android return link can navigate before the reload;
    // listen for the appUrlOpen itself if 300 ms ever proves too short.
    window.setTimeout(() => window.location.reload(), 300);
  });
  await Browser.open({ url });
}

/**
 * Save a generated file (CSV, QR image). On the web a normal download; in the app the
 * WebView ignores <a download>, so write it to the cache and open the share sheet
 * (Save to Files, AirDrop, mail).
 */
export async function saveFile(filename: string, data: Blob): Promise<void> {
  if (!isNativeApp()) {
    const url = URL.createObjectURL(data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return;
  }
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(data);
  });
  const { uri } = await Filesystem.writeFile({ path: filename, data: base64, directory: Directory.Cache });
  await Share.share({ title: filename, url: uri }).catch((e: unknown) => {
    // Closing the share sheet is not an error.
    if (!/cancel/i.test(e instanceof Error ? e.message : String(e))) throw e;
  });
}

/**
 * Turn an incoming deep link into an in-app route.
 * Accepts com.dishloopr.app://restaurant/x and https://dishloopr.nl/restaurant/x.
 */
export function deepLinkToRoute(url: string): string | null {
  try {
    if (url.startsWith(`${APP_SCHEME}://`)) {
      const rest = url.slice(`${APP_SCHEME}://`.length);
      return `/${rest.replace(/^\/+/, '')}`;
    }
    const parsed = new URL(url);
    if (/(^|\.)dishloopr\.(nl|com)$/.test(parsed.hostname)) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}` || '/';
    }
  } catch {
    /* not a URL we handle */
  }
  return null;
}
