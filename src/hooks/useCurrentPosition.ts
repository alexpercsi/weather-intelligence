import { useCallback, useState } from 'react';

import type { Coordinates } from '@/types/domain';

export class GeolocationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeolocationError';
  }
}

function describeGeolocationError(error: GeolocationPositionError): string {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return 'Location permission was denied. Allow it in your browser settings, or search for a place instead.';
    case error.POSITION_UNAVAILABLE:
      return 'Your device could not determine its location.';
    case error.TIMEOUT:
      return 'Finding your location took too long. Please try again.';
    default:
      return 'Could not get your location.';
  }
}

/** Asks the browser for the device position. Only call this from a user action. */
export function getCurrentPosition(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new GeolocationError('This browser does not support location access.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      (error) => reject(new GeolocationError(describeGeolocationError(error))),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  });
}

export function useCurrentPosition() {
  const [isLocating, setIsLocating] = useState(false);

  const locate = useCallback(async (): Promise<Coordinates> => {
    setIsLocating(true);
    try {
      return await getCurrentPosition();
    } finally {
      setIsLocating(false);
    }
  }, []);

  return { isLocating, locate };
}
