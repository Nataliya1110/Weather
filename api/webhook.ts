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
async function createAiWeatherMessage(city: string, forecast: string): Promise<string> {
  const apiKey = process.env.APPKILO_KEY;
  if (!apiKey) throw new Error("APPKILO_KEY is not configured");

  const prompt = "Місто: " + city + "\nФактичний прогноз:\n" + forecast +
    "\n\nСтвори українською короткий, красивий і щоразу новий супровід до прогнозу для Telegram." +
    "\nПоверни рівно три окремі розділи:" +
    "\n🧣 ПОРАДА ЗА ПОГОДОЮ — 1-2 речення з конкретною, доречною, іноді кумедною порадою (шапка, парасоля, прогулянка або затишний вечір). Орієнтуйся на фактичну погоду; не радь сидіти вдома без причини." +
    "\n💛 ПОБАЖАННЯ ДНЯ — 1-2 теплі речення з новим, щирим і ненав'язливим компліментом адресату." +
    "\n🔮 ПЕРЕДБАЧЕННЯ НА ДЕНЬ — 1-2 речення легкого позитивного розважального передбачення, не видавай його за факт." +
    "\nЗмінюй образи та формулювання, не повторюй шаблони. Доречні емодзі. Не вигадуй погодних фактів і не повторюй сам прогноз. Без вступу. Загалом до 500 символів.";

  const response = await fetch("https://ai-gateway.kilo.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + apiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "kilo-auto/free",
      messages: [
        { role: "system", content: "Ти — доброзичливий українськомовний автор коротких щоденних повідомлень про погоду. Пиши природно, образно, без повторів і без вигаданих погодних фактів." },
        { role: "user", content: prompt }
      ],
      temperature: 1.15,
      max_tokens: 260,
      stream: false
    }),
    signal: AbortSignal.timeout(8000)
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error("Kilo AI request failed (" + response.status + "): " + details.slice(0, 250));
  }
  const data = await response.json();
  const generated = data.choices?.[0]?.message?.content?.trim();
  if (!generated) throw new Error("Kilo AI returned an empty response");
  return generated;
}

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
    try {
      const forecast = await weatherText(text);
      if (forecast.startsWith("Не знайшла місто")) {
        await sendMessage(token, message.chat.id, forecast);
      } else {
        let aiMessage: string;
        try {
          aiMessage = await createAiWeatherMessage(text, forecast);
        } catch (error) {
          console.error("Kilo AI generation failed:", error);
          aiMessage = "✨ ПОРАДА ДНЯ\nОберіть одяг за відчуттями та подбайте про свій комфорт.\n\n💛 ПОБАЖАННЯ ДНЯ\nНехай ваша усмішка сьогодні додає світла всім навколо!\n\n🔮 ПЕРЕДБАЧЕННЯ НА ДЕНЬ\nНа вас чекає маленька приємність — будьте відкриті до несподіванок.";
        }
        await sendMessage(token, message.chat.id, forecast + "\n\n" + aiMessage);
      }
    } catch (error) {
      console.error("Weather request failed:", error);
      await sendMessage(token, message.chat.id, "Не вдалося отримати прогноз. Спробуйте трохи пізніше.");
    }
  }
  return res.status(200).json({ ok: true });
}
