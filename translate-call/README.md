# Translate Call — видеозвонок RU ↔ EN

1:1 видеозвонок с **двусторонним голосовым переводом** через [Gemini 3.5 Live Translate](https://ai.google.dev/gemini-api/docs/live-api/live-translate).

- **Видео** — WebRTC (peer-to-peer)
- **Голос** — не идёт напрямую; каждый слышит **перевод** речи собеседника
- **Ключ API** — из `D:\work\CallCenter\.env.local` (`GEMINI_API_KEY`)

## Быстрый старт (Windows)

1. Убедитесь, что в `..\`.env.local` есть `GEMINI_API_KEY=...`
2. Дважды кликните **`Запуск.bat`**
3. Откроется http://localhost:5180
4. Введите имя, код комнаты (например `call1`), выберите язык **Русский**
5. Отправьте ссылку собеседнику (кнопка «Копировать» в звонке) — он выбирает **English**, та же комната `call1`

**Наушники обязательны** — иначе микрофон подхватит перевод из колонок.

## Ручной запуск

```bash
cd translate-call
npm install
npm run dev
```

- Клиент: http://localhost:5180 (прокси `/ws` → сервер)
- Сервер: http://localhost:3100

## Как это работает

| Вы | Собеседник |
|---|---|
| Говорите по-русски | Говорит по-английски |
| Микрофон → Gemini (→ EN) → ему в наушники | Микрофон → Gemini (→ RU) → вам в наушники |
| Видео через WebRTC | Видео через WebRTC |

Задержка перевода обычно **1–4 секунды**.

## Production (один порт — для интернета)

```bash
npm run build
npm run start
# → http://localhost:3100  (и сайт, и WebSocket /ws)
```

Для доступа из другой страны **нельзя** давать ссылку `localhost` — нужен **публичный HTTPS-адрес** (браузер разрешает камеру/микрофон только на `localhost` или `https://`).

---

## Доступ из интернета (другой человек / другая страна)

### Вариант A — быстрый тест (ngrok, ~5 минут)

1. Соберите и запустите production:
   ```bash
   cd translate-call
   npm run build
   npm run start
   ```
2. Установите [ngrok](https://ngrok.com/download), в другом терминале:
   ```bash
   ngrok http 3100
   ```
3. Скопируйте **https**-URL вида `https://abc123.ngrok-free.app`
4. Отправьте собеседнику: `https://abc123.ngrok-free.app/?room=call1`
5. Вы заходите по той же ссылке, он — с языком **English**, вы — **Русский**

Пока окно `npm run start` и ngrok открыты — звонок работает.

### Вариант B — постоянный адрес (Cloudflare Tunnel)

У вас в ТЗ уже заложен Cloudflare — то же для translate-call:

1. Production на ПК или Ubuntu-сервере:
   ```bash
   npm run build
   npm run start
   ```
2. В [Cloudflare Zero Trust](https://one.dash.cloudflare.com/) → **Networks** → **Tunnels** → создайте туннель.
3. **Public hostname**, например `call.ваш-домен.com` → сервис `http://localhost:3100`
4. WebSocket (`/ws`) через Cloudflare Tunnel работает без доп. настроек.
5. Ссылка для гостя: `https://call.ваш-домен.com/?room=имя-комнаты`

Пример фрагмента `config.yml` cloudflared:

```yaml
ingress:
  - hostname: call.example.com
    service: http://localhost:3100
  - service: http_status:404
```

Ключ `GEMINI_API_KEY` остаётся **только на вашем сервере** — в ссылку не попадает.

### Вариант C — VPS (Ubuntu)

Тот же `npm run build && npm run start` за nginx/Caddy с HTTPS, или только Cloudflare Tunnel на сервере.

---

## На что обратить внимание

| Тема | Детали |
|---|---|
| **HTTPS** | Обязателен для гостя (не localhost). ngrok и Cloudflare дают его бесплатно. |
| **Ссылка** | В звонке кнопка «Копировать» подставит правильный домен, если вы уже зашли через публичный URL. |
| **Видео (WebRTC)** | Между странами обычно работает через STUN (уже в коде). Если у кого-то нет картинки, но перевод слышен — нужен TURN-сервер (можно добавить позже). |
| **Перевод** | Идёт через **ваш** сервер → Gemini; интернет у вас должен быть стабильным. |
| **Комната** | Любой, кто знает код (`call1`), может войти. Для приватности используйте длинный случайный код, например `meet-x7k2p9`. |

### Пример для друга за границей

1. Вы: `https://call.example.com` → имя, комната `interview-42`, **Русский**
2. Друг: `https://call.example.com/?room=interview-42` → имя, **English**
3. Оба в наушниках — говорите, слышите перевод.

---

Читаются из `D:\work\CallCenter\.env.local`:

| Переменная | Описание |
|---|---|
| `GEMINI_API_KEY` | Ключ [Google AI Studio](https://aistudio.google.com/apikey) (обязательно, не просроченный) |
| `TRANSLATE_CALL_PORT` | Порт сервера (по умолчанию 3100) |
