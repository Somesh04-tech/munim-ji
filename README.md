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

Munim Ji speaks first. You never pick a message; it activates by itself when money is credited.

1. Tap **English**, **हिन्दी** or **मराठी**, then **▶ Start Munim Ji**. That one tap lets the browser play sound and use the mic.
2. In the **Bank simulator** panel (marked *DEMO ONLY*, beside or below the app), press **Credit · Ramesh Patil ₹2,000**. You can also tick **Auto-send** for messages on a timer.
3. Munim Ji chimes and says, without any click: *"Sir, Ramesh Patil sent you 2,000 rupees. Is this chit fund, personal, or for someone else?"* Then it listens.
4. Say **"chit fund"**, then **"haan"**. The row appears in the ledger with a green tick.
5. Send the **OTP**, **Debit** or **Loan advert** messages. They're ignored and never appear on the owner's screen; the simulator log says why.
6. Send two credits quickly. The second one waits ("1 more waiting") and is announced as soon as the first is done.
7. Ask **"Who hasn't paid?"** and **"How much came in?"**
8. Say **"Remind them"**, then **"yes"**. For each pending member, tap **Open WhatsApp** and the reminder is filled in, so you only tap Send.
9. Say **"download"** to export the ledger as CSV.

**In Hindi or Marathi**, answer the same way in your language:
- **Hindi:** "चिट फंड", "हाँ", "सुनील को दे दो", "किसने नहीं दिया", "कितना आया", "याद दिलाओ"
- **Marathi:** "भिशी", "हो", "सुनीलला दे", "कोणी भरले नाही", "किती आले", "आठवण पाठवा"

English and romanized words ("haan", "total", "payment") are understood in every language, because owners mix them.

These also work:
- "send to Sunil"
- "no, personal", which corrects the category
- "Has Venkatesh paid?"
- "cancel"
- "change language"

**When something goes wrong:**
- **Names said differently:** a close name gets a check, e.g. *"vyankatesh"* → *"Did you mean Venkatesh Reddy?"*
- **A different amount:** if you say an amount that differs from the SMS, Munim Ji uses the SMS amount and says so.
- **Silence:** after 12 s of silence it asks again and shows a big **Say it again** button. After a second silence it stops listening and shows tap buttons plus **Change language**. The yes/no words come from all six languages: haan, ho, aamaam, avunu, houdu / nahi, illa, kadhu.

## How it works

- `munim-ji.html` is the whole app, a single file with no build step and no backend.
- **Every SMS enters through `onIncomingSms(text)`.** Rules (`classifySms`) keep credits and drop OTPs, debits, adverts and duplicates. Credits are queued and announced one at a time, whenever Munim Ji is free. Today the demo-only Bank simulator calls this function; a real Android app (reading SMS with permission) or a bank/UPI webhook can call it instead.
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

These cover SMS classification (credit, OTP, debit and advert), random simulator messages, intent matching, pending members, totals, reminders and CSV escaping.

## Scope of this prototype

- **Bank SMS:** come from a demo-only simulator. A real Android app would read SMS with the user's permission and call `onIncomingSms(text)`.
- **Planned AI step:** a small `/api/understand` server function would read any SMS format and free-form mixed-language answers, with today's rules as the fallback. See `notes/01 Plan.md`.
- **WhatsApp reminders:** use pre-filled `wa.me` links, not the paid API, so the owner taps Send.
- **Storage:** data stays in the page and clears on reload.
