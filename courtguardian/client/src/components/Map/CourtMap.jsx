import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { pluralize } from '../../utils/courtFormat';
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

const MAX_RADIUS_M = 100000; // /courts/search maximum

/**
 * Leaflet map of the courts that have coordinates. Default: one marker per court with a popup linking to it,
 * fitted to the results. isStatic: small non-interactive map (court page), no popups.
 * loadArea({ lat, lng, radius }, signal) => Promise<courts>: after fitting, and on every pan/zoom (debounced),
 * markers are added for the courts it returns in the visible area.
 */
export default function CourtMap({ courts, isStatic = false, label = 'Map', loadArea }) {
  const ref = useRef(null);
  const navigate = useNavigate();
  const [areaCount, setAreaCount] = useState(null);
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
    // court id -> marker. Area results only add: a zoomed-out view is wider than the radius cap, so removing would drop courts.
    const markers = new Map();
    const draw = (list) => {
      mapPoints(list).forEach(({ court, lat, lng }) => {
        if (markers.has(court.id)) return;
        // circleMarker avoids Leaflet's default PNG icons, which webpack does not resolve; colours come from CSS.
        const marker = L.circleMarker([lat, lng], { radius: 7, weight: 2, fillOpacity: 1, className: 'court-map__marker', interactive: !isStatic })
          .addTo(map);
        if (!isStatic) marker.bindPopup(() => popupFor(court, navigate));
        markers.set(court.id, marker);
      });
    };
    draw(courts);
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 15);
    else map.fitBounds(L.featureGroup([...markers.values()]).getBounds(), { padding: [24, 24], maxZoom: 15 });

    let timer;
    let controller;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        controller?.abort();
        controller = new AbortController();
        const center = map.getCenter();
        const radius = Math.min(MAX_RADIUS_M, Math.max(100, map.distance(center, map.getBounds().getNorthEast())));
        loadArea({ lat: center.lat, lng: center.lng, radius }, controller.signal)
          .then((list) => {
            draw(list);
            setAreaCount(markers.size);
          })
          .catch(() => {}); // aborted or offline: keep the markers already shown
      }, 300);
    };
    if (loadArea && !isStatic) {
      map.on('moveend', refresh);
      refresh();
    }
    return () => {
      clearTimeout(timer);
      controller?.abort();
      map.remove();
    };
  }, [courts, isStatic, navigate, loadArea]);

  if (!hasPoints) return null;
  return (
    <div
      ref={ref}
      className={`court-map${isStatic ? ' court-map--static' : ''}`}
      role="region"
      aria-label={areaCount === null ? label : `Map of ${pluralize(areaCount, 'court')}`}
    />
  );
}
