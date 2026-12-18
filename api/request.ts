export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).json({ error: "Метод не підтримується." });
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return res.status(500).json({ error: "Форма ще налаштовується. Спробуйте пізніше." });
  const body = req.body || {};
  const name = String(body.name || "").trim().slice(0, 80);
  const phone = String(body.phone || "").trim().slice(0, 40);
  const city = String(body.city || "").trim().slice(0, 80);
  const message = String(body.message || "").trim().slice(0, 1000);
  if (!name || !phone || !message) return res.status(400).json({ error: "Заповніть ім’я, телефон і повідомлення." });
  if (!/^[+()\d\s.-]{6,40}$/.test(phone)) return res.status(400).json({ error: "Перевірте номер телефону." });
  const text = [
    "📩 Нова заявка з сайту Weather Ukraine",
    "",
    "👤 Ім’я: " + name,
    "📞 Телефон: " + phone,
    "📍 Місто: " + (city || "не вказано"),
    "",
    "💬 Повідомлення:",
    message
  ].join("\n");
  try {
    const telegram = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text })
    });
    const result = await telegram.json();
    if (!telegram.ok || !result.ok) throw new Error("Telegram send failed");
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ error: "Не вдалося доставити заявку в Telegram. Спробуйте пізніше." });
  }
}
