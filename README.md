# Munim Ji

**Speak once. The books are kept.**

Munim Ji is a voice ledger for small business owners in India: chit fund (bhishi) organisers, shopkeepers, tiffin services and tailors. A payment arrives, Munim Ji announces it and asks how to record it. The owner answers by voice in Hindi, Marathi or English, and the sheet updates.

> **Status: working prototype, under development.** Real bank SMS reading (Android) and the daily cash log for shops are still in progress. The savings-group ledger works today.

## Screenshots

| Choose a language | A payment is saved | Who has not paid |
|---|---|---|
| ![Choose a language](docs/screenshots/1-choose-language.png) | ![Payment saved](docs/screenshots/2-payment-saved.png) | ![Who has not paid](docs/screenshots/3-who-has-not-paid.png) |

## Live demo

- **App:** https://munim-ji-production.up.railway.app
- **Video:** *(add the YouTube link here)*

## Run it with Docker

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) running.

```
git clone https://github.com/Somesh04-tech/munim-ji.git
cd munim-ji
docker compose up --build
```

Open **http://localhost:3000** in Chrome. Choose a language, press **Start**, and allow the microphone.

No keys are needed to start. Without keys the app runs in basic mode.

To stop it, press Ctrl+C, then run `docker compose down`.

## Turn on the AI agent and Indian-language voice (optional)

1. Copy `.env.example` to `.env`.
2. Set `LLM_PROVIDER` (for example `gemini`, `groq`, `openrouter` or `openai`) and `LLM_API_KEY`.
3. Optional: set `SPEECH_API_KEY` for Sarvam AI voice.
4. Restart with `docker compose up --build`.

Keys stay on the server. They are never sent to the browser, and `.env` is never committed.

## Try it

1. Press **Credit · Ramesh Patil ₹2,000** in the bank simulator. Munim Ji asks how to mark it.
2. Answer by voice or in **Test mode** (type): *personal*, *chit fund*, or *for Satish Patil*.
3. Press **Yes** to save. The row appears in the ledger.
4. Ask *who has not paid?* to hear the pending members.

Commands work in English, Hindi and Marathi, and can be mixed in one sentence.

## What works and what is next

| Works today | In progress |
|---|---|
| Voice answers in Hindi, Marathi and English | Reading real bank SMS on Android |
| Say "Munim ji" to wake it up | Daily cash log for shops and tiffin services |
| Ledger sheet with category and "for whom" | WhatsApp reminders with one tap |
| Who has not paid, and recording a payment by voice | Per-owner accounts |
| Move many payments to one person, with confirmation | Kannada, Tamil and Telugu screen text |
| CSV export | |

## Tests

```
npm install
npm test
```

## Project layout

- `munim-ji.html`: the app screen and voice handling
- `server/`: the server, the AI agent, the ledger tools and the speech adapter
- `public/logo.png`: the logo
- `docker-compose.yml` and `Dockerfile`: one-command start

## Notes

- The bank SMS in the demo is simulated. A real Android app would send each SMS to the same server endpoint.
- WhatsApp reminders are prepared on screen; the owner taps Send.
- The ledger is saved in a Docker volume, so it survives restarts.
