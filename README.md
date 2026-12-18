# Weather Ukraine

Telegram-бот и веб-приложение с прогнозом погоды по городам Украины.

## Возможности
- Погода сейчас и прогноз на 7 дней.
- Поиск населённых пунктов Украины.
- Telegram-команды /start и /help; отправьте название города, чтобы получить прогноз.
- Open-Meteo API — бесплатно, без API-ключа.

## Развёртывание на Vercel
1. Импортируйте этот репозиторий в Vercel.
2. Добавьте Environment Variable `TELEGRAM_BOT_TOKEN` (токен бота от BotFather).
3. После первого production deployment установите webhook:
   `https://api.telegram.org/bot<ТОКЕН>/setWebhook?url=https://<ВАШ-ДОМЕН>/api/webhook`
4. Проверка webhook:
   `https://api.telegram.org/bot<ТОКЕН>/getWebhookInfo`

`TELEGRAM_CHAT_ID` не требуется: бот отвечает в тот чат, откуда пришло сообщение. Никогда не коммитьте токен в GitHub.

## Локальная разработка
Vercel Functions находятся в `/api`. Установите Vercel CLI и запустите `vercel dev`.
