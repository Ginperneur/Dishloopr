import { useState, useCallback } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { isNativeApp } from '@/lib/native';

/** Native app: use the OS location permission flow instead of the WebView prompt. */
async function requestNativeLocation(): Promise<{ latitude: number; longitude: number }> {
  let perm = await Geolocation.checkPermissions();
  if (perm.location === 'prompt' || perm.location === 'prompt-with-rationale') {
    perm = await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] });
  }
  if (perm.location === 'denied' && perm.coarseLocation !== 'granted') {
    throw new Error('Locatietoegang geweigerd. Sta locatie toe in Instellingen > Dishloopr.');
  }
  try {
    const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
    return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
  } catch {
    throw new Error('Kon je locatie niet bepalen, probeer opnieuw');
  }
}

/** Web: fast, low-accuracy attempt first (works on desktop/wifi); fall back to GPS. */
function requestWebLocation(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser'));
      return;
    }
    const onSuccess = (position: GeolocationPosition) =>
      resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude });
    const onFinalError = (error: GeolocationPositionError) => {
      let errorMessage = 'Kon je locatie niet bepalen';
      switch (error.code) {
        case error.PERMISSION_DENIED:
          errorMessage = 'Locatietoegang geweigerd. Sta locatie toe in je browserinstellingen.';
          break;
        case error.POSITION_UNAVAILABLE:
          errorMessage = 'Locatie niet beschikbaar';
          break;
        case error.TIMEOUT:
          errorMessage = 'Locatie ophalen duurde te lang, probeer opnieuw';
          break;
      }
      reject(new Error(errorMessage));
    };
    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        if (err.code === err.PERMISSION_DENIED) return onFinalError(err);
        navigator.geolocation.getCurrentPosition(onSuccess, onFinalError, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 300000,
        });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  });
}

/** Whether the visitor already allowed location, so it can be used without asking again. */
export async function locationAllowed(): Promise<boolean> {
  try {
    if (isNativeApp()) {
      const perm = await Geolocation.checkPermissions();
      return perm.location === 'granted' || perm.coarseLocation === 'granted';
    }
    const perm = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    return perm?.state === 'granted';
  } catch {
    return false;
  }
}

interface Coords { latitude: number; longitude: number }

interface GeolocationState {
  latitude: number | null;
  longitude: number | null;
  error: string | null;
  loading: boolean;
}

interface UseGeolocationReturn extends GeolocationState {
  requestLocation: () => void;
  /** Gets the location only when it is already allowed: never shows a prompt or an error. */
  requestIfAllowed: () => Promise<Coords | null>;
  clearLocation: () => void;
}

export function useGeolocation(): UseGeolocationReturn {
  const [state, setState] = useState<GeolocationState>({
    latitude: null,
    longitude: null,
    error: null,
    loading: false,
  });

  const locate = useCallback(async (silent: boolean): Promise<Coords | null> => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const coords = await (isNativeApp() ? requestNativeLocation() : requestWebLocation());
      setState({ ...coords, error: null, loading: false });
      return coords;
    } catch (err) {
      setState(prev => silent
        ? { ...prev, loading: false }
        : { latitude: null, longitude: null, error: (err as Error).message, loading: false });
      return null;
    }
  }, []);

  const requestLocation = useCallback(() => { void locate(false); }, [locate]);

  const requestIfAllowed = useCallback(
    async () => ((await locationAllowed()) ? locate(true) : null),
    [locate],
  );

  const clearLocation = useCallback(() => {
    setState({
      latitude: null,
      longitude: null,
      error: null,
      loading: false,
    });
  }, []);

  return {
    ...state,
    requestLocation,
    requestIfAllowed,
    clearLocation,
  };
}

// Calculate distance between two points in km
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}
