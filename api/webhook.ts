type TelegramUpdate = { message?: { text?: string; chat: { id: number } } };
const weatherText = async (city: string): Promise<string> => {
  const geoUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
  geoUrl.search = new URLSearchParams({ name: city, count: "10", language: "uk", format: "json" }).toString();
  const geoRes = await fetch(geoUrl);
  const geo = await geoRes.json();
  const place = geo.results?.find((x: any) => x.country_code === "UA");
  if (!place) return "Не знайшла місто в Україні. Спробуйте написати назву українською або англійською.";
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(place.latitude), longitude: String(place.longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "auto", forecast_days: "2"
  }).toString();
  const res = await fetch(url); const w = await res.json();
  const names: Record<number,string> = {0:"Ясно",1:"Переважно ясно",2:"Мінлива хмарність",3:"Хмарно",45:"Туман",51:"Мряка",61:"Невеликий дощ",63:"Дощ",65:"Сильний дощ",71:"Сніг",73:"Сніг",75:"Сильний сніг",80:"Зливи",95:"Гроза"};
  const c = w.current;
  const lines = (w.daily.time as string[]).map((date: string,i: number) => {
    const day = i === 0 ? "Сьогодні" : "Завтра";
    const condition = names[w.daily.weather_code[i]] || "мінлива погода";
    return day+" ("+new Date(date+"T12:00:00").toLocaleDateString("uk-UA",{day:"numeric",month:"long"})+"): "+condition+", "+Math.round(w.daily.temperature_2m_min[i])+"°…"+Math.round(w.daily.temperature_2m_max[i])+"°C, опади "+Math.round(w.daily.precipitation_probability_max[i]||0)+"%";
  });
  return "🌤 Погода: "+place.name+(place.admin1?", "+place.admin1:"")+"\n"+
    "Зараз: "+Math.round(c.temperature_2m)+"°C, "+(names[c.weather_code]||"поточні умови")+"\n"+
    "Відчувається як: "+Math.round(c.apparent_temperature)+"°C\n"+
    "Вітер: "+Math.round(c.wind_speed_10m)+" км/год · Вологість: "+c.relative_humidity_2m+"% · Опади: "+c.precipitation+" мм\n\n"+
    "📅 Сьогодні та завтра:\n"+lines.join("\n");
};
const cityKeyboard = {
  keyboard: [
    [{ text: "Одеса" }, { text: "Київ" }],
    [{ text: "Дніпро" }, { text: "Ужгород" }],
    [{ text: "Харків" }]
  ],
  resize_keyboard: true,
  is_persistent: true
};
async function sendMessage(token: string, chatId: number, text: string) {
  await fetch("https://api.telegram.org/bot"+token+"/sendMessage", {
    method:"POST", headers:{"content-type":"application/json"},
    body:JSON.stringify({chat_id:chatId,text,disable_web_page_preview:true,reply_markup:cityKeyboard})
  });
}
export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).send("Method Not Allowed");
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token || !secret) return res.status(500).send("Bot token or webhook secret is not configured");
  const suppliedSecret = req.headers["x-telegram-bot-api-secret-token"];
  if (typeof suppliedSecret !== "string" || suppliedSecret !== secret) {
    return res.status(401).send("Unauthorized");
  }
  const update = req.body as TelegramUpdate;
  const message = update?.message;
  if (!message?.chat?.id || !message.text) return res.status(200).json({ ok: true });
  const text = message.text.trim();
  if (text === "/start" || text === "/help") {
    await sendMessage(token, message.chat.id, "Вітаю! ☀️ Оберіть місто на кнопках нижче — і я надішлю погоду зараз та прогноз на завтра.\n\nТакож можна написати назву міста вручну.");
  } else {
    try { await sendMessage(token, message.chat.id, await weatherText(text)); }
    catch { await sendMessage(token, message.chat.id, "Не вдалося отримати прогноз. Спробуйте трохи пізніше."); }
  }
  return res.status(200).json({ ok: true });
}
