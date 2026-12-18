import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { mapPoints } from './mapPoints';
import './CourtMap.css';

const TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Plain DOM because Leaflet popups are not React; textContent keeps court names inert.
function popupFor(court, navigate) {
  const path = `/courts/${encodeURIComponent(court.id)}`;
  const el = document.createElement('div');
  const link = document.createElement('a');
  link.href = path;
  link.textContent = court.name || 'Court';
  link.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(path);
  });
  el.appendChild(link);
  if (court.address) {
    const address = document.createElement('div');
    address.textContent = court.address;
    el.appendChild(address);
  }
  return el;
}

/**
 * Leaflet map of the courts that have coordinates. Default: one marker per court with a popup linking to it,
 * fitted to the results. isStatic: small non-interactive map (court page), no popups.
 */
export default function CourtMap({ courts, isStatic = false, label = 'Map' }) {
  const ref = useRef(null);
  const navigate = useNavigate();
  const hasPoints = mapPoints(courts).length > 0;

  useEffect(() => {
    const points = mapPoints(courts);
    if (!ref.current || !points.length) return undefined;
    const map = L.map(ref.current, {
      scrollWheelZoom: false,
      ...(isStatic && {
        dragging: false, zoomControl: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, tap: false,
      }),
    });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>'); // default prefix carries a flag icon
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    const markers = points.map(({ court, lat, lng }) => {
      // circleMarker avoids Leaflet's default PNG icons, which webpack does not resolve; colours come from CSS.
      const marker = L.circleMarker([lat, lng], { radius: 7, weight: 2, fillOpacity: 1, className: 'court-map__marker', interactive: !isStatic })
        .addTo(map);
      if (!isStatic) marker.bindPopup(() => popupFor(court, navigate));
      return marker;
    });
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 15);
    else map.fitBounds(L.featureGroup(markers).getBounds(), { padding: [24, 24], maxZoom: 15 });
    return () => map.remove();
  }, [courts, isStatic, navigate]);

  if (!hasPoints) return null;
  return <div ref={ref} className={`court-map${isStatic ? ' court-map--static' : ''}`} role="region" aria-label={label} />;
}
