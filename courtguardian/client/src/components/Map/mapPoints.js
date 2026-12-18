/** Courts with usable coordinates, as { court, lat, lng }. pg returns numeric columns as strings. */
export function mapPoints(courts) {
  return (courts || []).flatMap((court) => {
    if (court?.latitude == null || court?.longitude == null) return [];
    const lat = Number(court.latitude);
    const lng = Number(court.longitude);
    const valid = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    return valid ? [{ court, lat, lng }] : [];
  });
}
