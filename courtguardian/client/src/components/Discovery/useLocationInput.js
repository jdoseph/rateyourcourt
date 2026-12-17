import { useState } from 'react';
import { ApiError, apiFetch } from '../../api';

const EMPTY = { latitude: null, longitude: null };

/** Address box state plus geocoding. Typing a new address drops the old coordinates so a search never runs on a stale location. */
export default function useLocationInput({ onError, onLocated } = {}) {
  const [address, setAddressState] = useState('');
  const [coords, setCoords] = useState(EMPTY);
  const [locating, setLocating] = useState(false);

  const setAddress = (value) => {
    setAddressState(value);
    setCoords(EMPTY);
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      onError?.('Geolocation is not supported by this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords: { latitude, longitude } }) => {
        setCoords({ latitude, longitude });
        try {
          const data = await apiFetch('/discovery/reverse-geocode', { method: 'POST', body: { latitude, longitude } });
          if (data?.formatted_address) setAddressState(data.formatted_address);
        } catch {
          // The coordinates are enough to search; the address text is only a convenience.
        }
        setLocating(false);
        onLocated?.();
      },
      () => {
        setLocating(false);
        onError?.('Unable to get your location. Please enter an address instead.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  };

  /** Coordinates for the current input, geocoding the address when needed. Throws with a user-facing message. */
  const resolveCoords = async () => {
    if (coords.latitude !== null && coords.longitude !== null) return coords;
    try {
      const data = await apiFetch('/discovery/geocode', { method: 'POST', body: { address: address.trim() } });
      const next = { latitude: Number(data.latitude), longitude: Number(data.longitude) };
      setCoords(next);
      return next;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        throw new Error('Log in to search by address, or use your current location.');
      }
      throw err;
    }
  };

  return { address, setAddress, coords, locating, locateMe, resolveCoords };
}
