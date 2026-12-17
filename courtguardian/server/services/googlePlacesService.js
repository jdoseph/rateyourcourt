const axios = require('axios');
const { safeErrorSummary } = require('./discoveryHelpers');

// Statuses that will fail for every following call too, so the search must stop instead of burning quota.
const FATAL_STATUSES = new Set(['OVER_QUERY_LIMIT', 'REQUEST_DENIED', 'RESOURCE_EXHAUSTED', 'NO_API_KEY']);

const SEARCH_TERMS = {
  Tennis: ['tennis court', 'tennis club', 'tennis center'],
  Pickleball: ['pickleball court', 'pickleball club', 'pickleball center'],
  Basketball: ['basketball court', 'basketball gym', 'sports complex'],
  Volleyball: ['volleyball court', 'volleyball club', 'beach volleyball'],
  Badminton: ['badminton court', 'badminton club', 'badminton center'],
  Padel: ['padel court', 'padel club', 'padel center'],
};

// Whole-word match on the name only: substring matching dropped "Lincoln Park" (inc) and "Martin Luther King" (mart).
const BLACKLIST = new RegExp(
  '\\b(' + [
    'supply', 'supplies', 'store', 'shop', 'retail', 'equipment', 'gear', 'apparel', 'clothing',
    'outlet', 'warehouse', 'depot', 'llc', 'inc', 'corp', 'corporation', 'enterprises', 'ltd',
    'manufacturer', 'distributor', 'wholesale', 'manufacturing', 'factory',
    'repair', 'maintenance', 'consulting', 'stringing', 'real estate', 'realty', 'construction',
  ].join('|') + ')\\b',
  'i'
);

const EXCLUDED_TYPES = [
  'clothing_store', 'sporting_goods_store', 'store', 'shoe_store', 'electronics_store',
  'shopping_mall', 'department_store', 'insurance_agency', 'finance', 'real_estate_agency',
];

const SPORT_KEYWORDS = /\b(tennis|pickleball|basketball|volleyball|badminton|padel|courts?|club|center|centre|complex|facility|park|recreation|rec|sports|athletic|racquet|racket|gym|ymca)\b/i;
const RELEVANT_TYPES = ['park', 'gym', 'sports_complex', 'stadium', 'school', 'university'];

function placesError(status) {
  const err = new Error(`Google Places API error: ${status}`);
  err.placesStatus = status;
  return err;
}

// Check a Text Search result (it already carries name, types, business_status) before paying for Details.
function isValidCourt(place) {
  if (!place || !place.name) return false;
  if (place.business_status === 'CLOSED_PERMANENTLY') return false;
  if (BLACKLIST.test(place.name)) return false;
  const types = place.types || [];
  if (types.some(t => EXCLUDED_TYPES.includes(t))) return false;
  return SPORT_KEYWORDS.test(place.name) || types.some(t => RELEVANT_TYPES.includes(t));
}

function transformToCourtData(place, sportType) {
  return {
    name: place.name,
    sport_type: sportType,
    sport_types: [sportType],
    address: place.formatted_address,
    latitude: place.geometry?.location?.lat,
    longitude: place.geometry?.location?.lng,
    google_place_id: place.place_id,
    google_rating: place.rating,
    google_total_ratings: place.user_ratings_total,
    phone_number: place.formatted_phone_number,
    website_url: place.website,
    opening_hours: place.opening_hours ? {
      open_now: place.opening_hours.open_now,
      periods: place.opening_hours.periods,
      weekday_text: place.opening_hours.weekday_text,
    } : null,
    // Google sends 0 for free places; the courts CHECK only allows 1..4.
    price_level: [1, 2, 3, 4].includes(place.price_level) ? place.price_level : null,
    photos: place.photos ? place.photos.map(p => ({
      photo_reference: p.photo_reference,
      width: p.width,
      height: p.height,
    })) : null,
    verification_status: 'pending',
    discovery_source: 'google_places',
    surface_type: '?',
    lighting: null,
    court_count: null,
  };
}

class GooglePlacesService {
  constructor() {
    this.apiKey = process.env.GOOGLE_PLACES_API_KEY;
    this.http = axios.create({
      baseURL: 'https://maps.googleapis.com/maps/api',
      timeout: 10000,
      params: { key: this.apiKey },
    });
    if (!this.apiKey) {
      console.warn('GOOGLE_PLACES_API_KEY not set; court discovery and geocoding are disabled.');
    }
  }

  requireKey() {
    if (!this.apiKey) throw placesError('NO_API_KEY');
  }

  async get(path, params, okStatuses = ['OK']) {
    try {
      const { data } = await this.http.get(path, { params });
      if (!okStatuses.includes(data.status)) throw placesError(data.status);
      return data;
    } catch (error) {
      console.error(`Google API ${path} failed: ${safeErrorSummary(error)}`);
      throw error;
    }
  }

  async searchCourts(latitude, longitude, radius = 5000, sportType) {
    this.requireKey();
    const terms = SEARCH_TERMS[sportType] || [`${String(sportType).toLowerCase()} court`];

    const seen = new Set();
    const candidates = [];
    for (const query of terms) {
      const data = await this.get('/place/textsearch/json', {
        query,
        location: `${latitude},${longitude}`,
        radius,
        type: 'establishment',
      }, ['OK', 'ZERO_RESULTS']);
      for (const place of data.results || []) {
        if (seen.has(place.place_id)) continue;
        seen.add(place.place_id);
        if (isValidCourt(place)) candidates.push(place);
      }
    }

    const courts = [];
    for (const place of candidates) {
      try {
        const details = await this.getPlaceDetails(place.place_id);
        courts.push(transformToCourtData({ ...place, ...details }, sportType));
      } catch (error) {
        if (FATAL_STATUSES.has(error.placesStatus)) throw error;
        // One bad place should not drop the batch; fall back to the Text Search data.
        courts.push(transformToCourtData(place, sportType));
      }
    }
    return courts;
  }

  async getPlaceDetails(placeId) {
    this.requireKey();
    const data = await this.get('/place/details/json', {
      place_id: placeId,
      fields: 'place_id,name,formatted_address,geometry,rating,user_ratings_total,formatted_phone_number,website,opening_hours,price_level,photos,types,business_status',
    });
    return data.result;
  }

  async geocodeAddress(address) {
    this.requireKey();
    const data = await this.get('/geocode/json', { address });
    const result = data.results[0];
    if (!result) throw placesError('ZERO_RESULTS');
    return {
      latitude: result.geometry.location.lat,
      longitude: result.geometry.location.lng,
      formatted_address: result.formatted_address,
    };
  }

  async reverseGeocode(latitude, longitude) {
    this.requireKey();
    const data = await this.get('/geocode/json', { latlng: `${latitude},${longitude}` });
    const result = data.results[0];
    if (!result) throw placesError('ZERO_RESULTS');
    return { formatted_address: result.formatted_address, latitude, longitude };
  }
}

module.exports = new GooglePlacesService();
module.exports.isValidCourt = isValidCourt;
module.exports.transformToCourtData = transformToCourtData;
