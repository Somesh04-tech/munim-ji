# Munim Ji

A voice-first payment ledger for small business owners in India: chit fund (bhishi) organisers, tiffin services, shopkeepers and tailors. When a payment arrives, the owner hears who paid, says what it was for, confirms with a "haan", and it's recorded. No typing.

Built for **Build for Bharat** (Wispr Flow × Scaler), Round 2.

**Live demo:** https://munim-ji-pearl.vercel.app (open it in Chrome and allow the microphone)

## Run it

```
docker compose up --build
```

Then open **http://localhost:3000** in Chrome.

- No API keys and no `.env` are needed. The app uses only the browser's built-in speech recognition and speech output (Web Speech API).
- Browsers only allow the microphone on `localhost` or HTTPS. If you open the app on another host over plain HTTP, the mic is blocked. The app then says so and opens **Test mode**, where you can type the same commands.
- Without Docker, open `munim-ji.html` through any local web server, e.g. `python3 -m http.server 3000`, then visit `http://localhost:3000/munim-ji.html`.

## Try this flow

1. Tap **English**.
2. Tap **Simulate incoming SMS** and pick the *Ramesh Patil* message. The OTP message is filtered out and never shown.
3. Munim Ji says: *"Ramesh Patil sent 2,000 rupees. Is this chit fund, personal, or for someone else?"*
4. Say **"chit fund"**, then **"yes"**. The row appears in the ledger with a green tick.
5. Ask **"Who hasn't paid?"**, then **"How much came in?"**
6. Say **"Remind them"**, then **"yes"**. A card appears for each pending member: tap **Open WhatsApp** and the reminder is filled in, so you only tap Send. Say or tap **"skip"** to move on.
7. Say **"download"** to export the ledger as CSV.

These also work: "send to Sunil", "no, personal" (corrects the category), "cancel", "change language". The yes/no words come from all six languages: haan, ho, aamaam, avunu, houdu / nahi, illa, kadhu.

## How it works

- `munim-ji.html` is the whole app, a single file with no build step and no backend.
- A **language table** (`LANG`) holds every spoken and on-screen phrase, the yes/no words, category synonyms (bhishi, chitti, seettu, swantha…) and command phrases, separate from the logic.
- A small **state machine** (`idle → await_category → await_other_name → await_confirm`) drives the conversation.
- Speech, the typed test mode and the tap buttons all produce the same intents.
- **Safety rules:**
  - Nothing is saved without an explicit yes.
  - The amount always comes from the SMS, never from speech.
  - Tap buttons are always available as a fallback.

## Tests

```
node tests/logic.test.js
```

These cover SMS parsing, the OTP filter, intent matching, pending members, totals and CSV escaping.

## Scope of this prototype

- **Bank SMS:** simulated. A real Android app would read SMS with the user's permission.
- **WhatsApp reminders:** use pre-filled `wa.me` links, not the paid API, so the owner taps Send.
- **Storage:** data stays in the page and clears on reload.
