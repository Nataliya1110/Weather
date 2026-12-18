type GeoResult = { results?: Array<{ name: string; latitude: number; longitude: number; country_code?: string; admin1?: string }> };
export default async function handler(req: any, res: any) {
  const city = String(req.query?.city || "").trim();
  if (!city || city.length > 80) return res.status(400).json({ error: "Вкажіть назву міста." });
  try {
    const geoUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
    geoUrl.search = new URLSearchParams({ name: city, count: "10", language: "uk", format: "json" }).toString();
    const geoResponse = await fetch(geoUrl);
    if (!geoResponse.ok) throw new Error("Помилка сервісу пошуку міст.");
    const geo = await geoResponse.json() as GeoResult;
    const place = geo.results?.find(x => x.country_code === "UA");
    if (!place) return res.status(404).json({ error: "Місто України не знайдено. Спробуйте іншу назву." });
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({
      latitude: String(place.latitude), longitude: String(place.longitude),
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
      timezone: "auto", forecast_days: "7"
    }).toString();
    const weatherResponse = await fetch(url);
    if (!weatherResponse.ok) throw new Error("Не вдалося завантажити прогноз.");
    const weather = await weatherResponse.json();
    return res.status(200).json({ name: place.name, region: place.admin1, ...weather });
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : "Тимчасова помилка погоди." });
  }
}
