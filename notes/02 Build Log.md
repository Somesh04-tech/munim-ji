# Munim Ji: Build Log

Plan: [[01 Plan]]

## Step 1: Voice skeleton (2026-11-28)

**Built** (`munim-ji.html`, single file, English only)
- Language screen with six buttons in their own scripts. Only English is enabled for now; the others show "Coming soon". The choice is saved in `localStorage`.
- Large mic button in a bottom bar. Recognition uses `en-IN` and shows a live (interim) transcript and a confidence percentage. Replies are spoken with an en-IN voice when the device has one, and also shown as large text.
- "Simulate incoming SMS" lists 5 bank messages in different formats. The 1 OTP message is filtered out and never shown; the app only shows a count of hidden messages. The parser handles `Rs`, `Rs.`, `INR`, `₹`, and names after `from`, `by` or in `(…)`.
- Conversation states: `idle → await_category → (await_other_name) → await_confirm → idle`. Category words come from a synonym list (bhishi, chitti, seettu, swantha, sondha…). "Send to Sunil" captures the name; "someone else" alone asks "Who is this money for?"
- Yes/no accepts words from all six languages. "No, personal" corrects the category and asks again. A plain "no" goes back to the category question. Nothing is saved without a yes.
- When a payment is saved: a green tick, the new ledger row (date, name, amount, category) highlighted, and the SMS marked as saved.
- Global commands work in any state: change language, cancel, who hasn't paid (compared against 8 sample members), how much came in. If a question was open, the app answers and then asks it again.
- After a question, the mic reopens automatically. If nothing is heard, the app asks once more, then waits for a tap.
- Tap buttons for categories and yes/no. A test-mode text box feeds the same logic as speech. If the browser has no recognition, a banner appears and test mode opens.

**Verified**
- 23 automated checks of the parser and intent matching, run in Node against the script inside the HTML: all pass.
- Headless Chrome render of the language screen and of a scripted flow: no JS errors, and the layout holds.
- **Not yet verified:** live microphone and speech output on a real device.

**Known gaps (planned for later steps)**
- No CSV export or WhatsApp reminders yet.
- No spoken amounts and no fuzzy matching of names ("Did you mean…?").
- No chime fallback when the device has no voice for the language.
- Recognition errors such as `network` or `audio-capture` are treated as "could not hear".
- The ledger is kept only in memory, so a page reload clears it.

## Hosting (2026-11-28)

- Pushed to the public GitHub repo https://github.com/Somesh04-tech/munim-ji.
- Deployed to Vercel at https://munim-ji-pearl.vercel.app. `/` redirects to `/munim-ji`.
- `.vercelignore` keeps `notes/`, the brief, the tests and the Obsidian files off the site.

## Step 2: CSV export and members panel (2026-11-28)

**Built**
- **Download CSV** button next to the Ledger heading. Voice and typed commands such as "download", "export", "csv", "excel" and "sheet" work in any state.
  - Columns: Date (YYYY-MM-DD), Name, Amount, Category, For whom.
  - Written as UTF-8 with a byte-order mark, so Excel shows Indian scripts correctly later.
  - Cells starting with `= + - @` are escaped, so spreadsheet formulas can't run.
  - File name: `munim-ji-ledger-YYYY-MM.csv`.
- **Members this month** panel: all 8 members shown as Paid or Pending, with an "X of 8 paid" counter. It updates as soon as a row is saved.
- **Bug fixed:** a mic session opened for an earlier question stayed open after the app moved on, for example after typing in test mode or tapping an SMS while listening. When it ended, the app wrongly said "I could not hear that", sometimes several times.
  - The app now stops any open mic session before it speaks.
  - The listening guard is set immediately, and end events from old sessions are ignored.

**Verified**
- `tests/logic.test.js` (moved into the repo): all checks pass, including the new ones for the export command and CSV escaping.
- Headless Chrome trace of the scripted flow (2 saves, then "download the sheet"): replies arrive in the right order, with no stray "could not hear".
- **Not yet verified:** the actual file download on a phone.

## Round 2 submission setup (2026-11-28)

The requirements come from the Build for Bharat Round 2 dashboard: a public repo, `docker-compose.yml` starting the app with one command, the app (not a default page) on the published port, no secret keys, a YouTube video of 3 minutes or less, and a pitch deck PDF. Deadline: **30 Nov, 11:59 pm, one submission only**.

- Added a `Dockerfile` (nginx:1.27-alpine). It copies `munim-ji.html` over nginx's default `index.html`, so `/` shows the app.
- Added `docker-compose.yml`, which publishes port **3000 → 80**. Run `docker compose up --build`, then open http://localhost:3000.
- Added `.dockerignore`, and a `README.md` with run steps, a demo flow, the architecture and tests.
- No keys and no `.env` are needed, so no `.env.example` is required.
- **Not verified:** Docker isn't installed on this Mac, so the container hasn't been built or run yet.

## Step 3: WhatsApp reminders (2026-11-28)

**Built**
- **"Remind them"** (also "send reminders", "whatsapp", "message them", "yaad dilao") asks *"Send a reminder to 6 people: Sunita, Mohammed, …?"* Nothing happens without a yes.
- **On yes,** a card appears per pending member: "Reminder i of n", the message preview, a large green **Open WhatsApp · Name** link (`https://wa.me/<phone>?text=…`) and a **Skip** button. Voice "skip" or "next" also works; "stop" or "cancel" ends the reminders.
- **Why a tap:** browsers block opening WhatsApp without a user tap, and this also keeps the owner in control. After a tap the next card appears, and at the end the app says "Done. X reminders opened, Y skipped."
- **Message text** comes from the `LANG` table (`reminder`): *"Namaskar Sunita, this month's chit amount of Rs 2,000 is pending. Please pay when convenient. Thank you."*
- **Members panel:** reminded members show a blue **Reminded** tag.
- **"Remind" during a payment:** asking for reminders while a payment question is open replies "Let us finish this first", then asks the question again.
- **Help text** now matches the brief: "payments, who has not paid, reminders and totals".

**Verified**
- `tests/logic.test.js`: all checks pass, including 11 new ones covering remind intents, the yes/no/skip/stop states, the wa.me URL and the message text.
- Headless Chrome trace of the full flow: 2 saves, then remind, yes, one card opened and 5 skipped. Result: "Done. 1 reminder opened, 5 skipped", with the panel showing Paid ×2, Reminded ×1, Pending ×5.
- **Not yet verified:** opening WhatsApp on a real phone, which needs the WhatsApp app. The sample phone numbers (`9198000000xx`) are fake, so in the demo WhatsApp may say the number isn't on WhatsApp. The message is still filled in correctly.

## Step 1b: Munim Ji activates by itself (2026-11-28)

**Change of direction:** Munim Ji is an assistant that speaks first when money is credited. The owner no longer picks a message in a dashboard.

**Built**
- **Removed** "Simulate incoming SMS" and the SMS list from the owner's screen.
- **Start screen:** after choosing a language, the owner sees one **▶ Start Munim Ji** button. The tap:
  - creates the audio context for the chime;
  - speaks "Munim Ji is on…", which unlocks speech on mobile browsers;
  - asks for mic permission once (`getUserMedia`), so later auto-listening needs no tap.

  The header then shows a blinking **● Watching for payments**.
- **`onIncomingSms(text)`** is the single entry point, also exposed as `window.onIncomingSms`.
  - It classifies the message with `classifySms()`: OTP (checked first), then debit (`debited`, `spent`, `withdrawn`, `paid to`, `purchase`), then not a credit, then unreadable.
  - It drops duplicates by exact text, then queues the credit.
  - `pump()` announces the next credit only when Munim Ji is started, the app screen is visible, the state is `idle`, and it isn't speaking or listening.
  - `pump()` runs after every reply, after every mic session and on every new SMS.
- **Announcement:** a two-note chime, then *"Sir, Ramesh Patil sent you 2,000 rupees. Is this chit fund, personal, or for someone else?"*, then listening. The payment card shows "· N more waiting".
- **"Change language"** during a question puts the payment back at the front of the queue, so it's asked again in the new language.
- **Bank simulator** (dark panel, dashed amber border, "DEMO ONLY · not part of Munim Ji"). It sits beside the app at ≥1100px and below it on phones.
  - 9 sample messages: 5 credits in different bank formats, plus OTP, UPI debit, card spend and a loan advert that contains "credited".
  - **Send a random credit:** 4 formats; 75% from members, 25% from other payers.
  - **Auto-send** every 15, 30 or 60 s: 70% credits, 30% messages that must be ignored.
  - A **What happened** log showing the outcome of each message, e.g. "ignored: OTP (never shown)" or "queued: Munim Ji will announce it next".
- **Planned the AI step (step 7)** in [[01 Plan]]: the `POST /api/understand` server function, its JSON contracts, the rules fallback, the "key not set" behaviour and the Docker change.

**Verified**
- `tests/logic.test.js`: all checks pass.
  - New checks: classification of all 9 samples; OTP wins even when the message also says "credited"; "not a credit"; 200 random simulator credits all parse.
  - The earlier checks for intents, totals, reminders and CSV still pass.
- Headless Chrome trace:
  1. Start, then Ramesh's credit arrives and is **announced with no click**.
  2. While that question is open, Priya's credit, an OTP, a debit and a duplicate of Ramesh arrive. The card shows "1 more waiting"; the OTP, debit and duplicate are ignored.
  3. "chit fund", then "haan": the payment is saved.
  4. **Priya is announced by herself.**
  5. The owner's screen never contains "OTP".
- Screenshots at desktop width (simulator beside the app) and phone width (start screen).
- **Not yet verified:** real-phone behaviour of the auto-announcement and auto-listen with no tap after Start. Browsers can differ here.

## Fix: "I could not hear that" repeating right after the announcement (2026-11-28)

**Reported:** after Munim Ji announced a payment, it didn't wait for an answer. It kept saying "Sorry, I could not hear that" again and again.

**Causes**
1. **Silence window too short:** Chrome ends a recognition session after a few seconds of silence (often about 3 s on Android). Every such ending was treated as a miss.
2. **Mic opened too early:** it opened as soon as the speech engine reported it had finished. On Android that often comes before the voice has actually stopped, so the session ended at once.
3. **Wrong errors counted as misses:** `network` and `audio-capture` errors went down the same "could not hear" path.
4. **Partial words discarded:** words Chrome heard but never finalised were thrown away.

**Fix**
- **12-second answer window** (`LISTEN_WINDOW_MS`): silent session endings inside it quietly restart listening. "I could not hear that" is said only when the whole window passes in silence.
- **`listenWhenQuiet()`:** opens the mic only after the speech engine has really finished (`speaking` and `pending` are false), plus 350 ms.
- **Misses:**
  - First miss: "I could not hear that, please say it again", then the question again, then listen.
  - Second miss: "I still could not hear you. Tap the mic or a button when you are ready." Auto-listening then stops, and the tap buttons stay on screen.
- **Errors:** `network` and `audio-capture` show a clear one-time banner ("needs internet" / "no microphone found") and open test mode instead of looping.
- **Partial words:** used when there is no final result.
- **No overlap:** a silent restart never starts while a new reply is being spoken.

**Verified:** headless Chrome with a fake recognizer that ends every session after 3 s of silence, as Android does.
- **Scenario A, no answer:** 4 quiet sessions (~12 s), one "could not hear" plus the question again, 4 more sessions, then "still could not hear you, tap the mic". Then it stops; 8 sessions in total and no loop.
- **Scenario B, 6 s pause then "chit fund", then "haan":** recognised normally and the payment was saved.
- `tests/logic.test.js`: all checks pass.
- **Not yet verified on a real Android phone:** please test.

## Step 4: Error handling (2026-11-28)

**Built**
- **Retry button:** after a miss, a large **🎤 Say it again** button appears first in the answer area. It stops any speech and listens again.
  - After the second miss, a **🌐 Change language** button is added. The brief: "if it fails twice… show the language buttons".
  - Auto-listening stops; the category, yes/no and Retry buttons stay. Any heard answer or state change clears the miss UI.
- **Low confidence:** below `MIN_CONFIDENCE` (0.3; 0 means "not reported" and is accepted), the transcript is still shown but treated as a miss. It's safer to ask again than to save a wrong money entry.
- **"Did you mean …?"** (`matchMember`): Levenshtein similarity on full and first names, plus a sound-alike key (x→ks, w→v, sh/ch/z→s, ph→f, vowels collapsed, h dropped, doubled letters merged).
  - An exact full or first name is used directly. A close match (score ≥ 0.6) asks first, via the new state `await_name_confirm`. Otherwise the name is kept as said, e.g. "Anil".
  - Used for "send to X" / "someone else" → name, and for the new global question **"Has / Did X pay?"**, which answers "Yes, … has paid 2,000 rupees this month" or "No, … has not paid".
  - "Has everyone paid?" gives the pending list.
- **Spoken amounts** (`parseSpokenAmount`): handles digits, "2,000", English number words ("fifteen hundred", "two thousand five hundred"), lakh and "2k".
  - If the owner says an amount different from the SMS, Munim Ji says *"You said 1,500, but the bank message says 2,000 rupees. I will use 2,000."*
  - A "yes" that comes with a different amount does **not** save; it asks again.
- **No voice for the language:** Munim Ji shows a banner once, then shows the text and plays a chime instead of speaking in another language. It applies to non-English languages only, so it takes effect in step 5.
- **en-IN retry:** after the first miss in a non-English language, the next listening session uses `en-IN` once. This also takes effect in step 5.

**Verified**
- `tests/logic.test.js`: all checks pass. New checks cover 10 spoken-amount cases, 8 fuzzy-name cases, "has / did X pay" (including "not", "who has not paid" and "has everyone paid"), and yes/no in the name check.
- Headless Chrome with a fake recognizer:
  1. Announcement, then "someone else", then "vyankatesh" → **"Did you mean Venkatesh Reddy?"**
  2. "haan" → confirm question.
  3. "yes fifteen hundred" → **amount-mismatch notice, asked again**.
  4. "yes" → saved as money for Venkatesh Reddy, ₹2,000.
  5. Next payment with silence → one re-ask, then "still could not hear you". The screen shows **Say it again | Chit fund | Personal | Someone else | Change language**.
  6. "has laxmi paid" → "Did you mean Lakshmi Iyer?" → "yes" → "No, Lakshmi Iyer has not paid this month", then back to the open question.
- **Not yet verified** on a real phone.

## Step 5: Hindi and Marathi (2026-11-28)

**Built**
- **`LANG.hi`** (`hi-IN`) and **`LANG.mr`** (`mr-IN`): every UI string and spoken line, plus:
  - yes/no words;
  - category words (Marathi includes suffixed forms such as भिशीचे / भिशीसाठी);
  - command phrases;
  - number words: Hindi दो हजार, डेढ़ हज़ार 1,500, ढाई हजार 2,500, पांच सौ; Marathi दोन हजार, दीड 1,500, अडीच 2,500, पाचशे 500, शंभर;
  - "has X paid" patterns: क्या वेंकटेश ने पैसे दिए / वेंकटेशने पैसे भरले का;
  - "for whom" patterns: Hindi सुनील को दे दो; Marathi सुनीलला दे / सुनीलसाठी, where the particle is attached to the name;
  - the reminder text: नमस्कार … रु. 2,000 बाकी है / आहे … धन्यवाद.

  The language buttons enable themselves, because `LANG` now has `hi` and `mr`.
- **`prepareLang()`** normalizes every word list, then adds the English and romanized words to Hindi and Marathi. Owners mix them: "haan", "total", "payment". This also makes the en-IN retry useful.
- **`normalize()`** now unifies Devanagari spellings:
  - Unicode normalization first, then the nukta is removed (हज़ार = हजार, छोड़ो = छोडो, दुसऱ्या = दुसर्या);
  - chandrabindu becomes anusvara (हाँ = हां);
  - Devanagari digits become ASCII (२००० = 2000).
- **Names spoken in Devanagari:** `devaToLatin()` (consonants, matras, inherent and final schwa) lets वेंकटेश, लक्ष्मी, रमेश पाटील and व्यंकटेश match the SMS names directly. Same name in a different script means no "Did you mean?" question.
- **Category handling:**
  - "No, personal" now strips the current language's no-words, so it works in Hindi and Marathi too;
  - Marathi `otherPattern` detects …ला / …साठी suffixes as "someone else".
- **A scale word alone counts as one of it:** "हजार रुपये" = 1,000. Fractions such as डेढ़ and अडीच are rounded to whole rupees.
- **Ledger dates** are shown in the chosen language's locale.
- **Fuzzy name threshold raised from 0.6 to 0.75.** The Hindi trace showed "सुनील को दे दो" asking "Did you mean Sunita Deshmukh?". Sunil is a different person. Vyankatesh (0.8), "venkatesh redy" (0.93) and laxmi/lakshmi (sound match) still match.

**Verified**
- `tests/logic.test.js`: all checks pass.
  - **Key-parity check:** hi and mr have every key that en has, with the same types.
  - About 50 Hindi and Marathi checks: categories, someone-else with name extraction, yes/no (including romanized), corrections, every command, "has X paid", amounts, transliteration, Devanagari name matching, and "Sunil is not Sunita".
- **Headless Chrome, Hindi**, with a fake recognizer answering in Devanagari:
  - recognition runs in `hi-IN`;
  - after a miss, one `en-IN` retry session, then back to `hi-IN`;
  - "हाँ जी" saves; "किसने नहीं दिया" lists the pending members and repeats the open question;
  - the chip shows 🌐 हिन्दी and `<html lang="hi">`.
- **Headless Chrome, Marathi:** "भिशीचे आहेत" → chit fund, "हो" → saved; "कोणी भरले नाही" → 7 pending.
- Screenshots in both languages: replies, buttons, ledger, members panel and counters all render in Devanagari.
- **Not yet verified:**
  - **Real Android:** what Chrome actually returns for `hi-IN` / `mr-IN` speech, and whether the phone has Hindi and Marathi voices. Without a voice, the app shows the text and chimes, as built in step 4.
  - **Translation review:** a native speaker should check the wording.

## Change of direction: agentic Munim Ji, steps A1 and A2 (2026-11-28)

The plan for this was written first; see "Agentic Munim Ji" in [[01 Plan]].

**A1: Server (`server/`)**
- **Express on port 3000.** It serves the page at `/` and these routes:
  - `GET /api/state`: ledger plus `meta.mode` (`ai` | `basic`) and the model;
  - `POST /api/sms`, `POST /api/agent`;
  - `POST /api/tools/:name`: only `mark_payment` and `add_note`, for basic mode;
  - `POST /api/reset`: demo only.
- **`store.js`:** `data/ledger.json` holds the account balance (seed ₹48,500), 8 members with a ₹2,000 monthly due, and payments. Writes are atomic (temp file, then rename), and the ledger is seeded on first start.
- **`tools.js`:** `get_balance`, `get_total_received(period)`, `list_unpaid(month)`, `list_members`, `list_recent_payments(n)`, `mark_payment(id, category, member, for_whom, period, note)`, `add_note`, `prepare_whatsapp_reminder(member, lang)`.
  - Every tool validates its input; model output is untrusted.
  - Member names: an exact match is used directly; a close match returns `unsure_member`, so the agent asks; anything else returns `not_a_member`.
  - Reminders return a wa.me link as an action. Nothing is sent.
- **`agent.js`:**
  - **Model:** Claude through `@anthropic-ai/sdk` 1.14 (`claude-opus-5-5` by default, configurable via `LLM_MODEL`), effort `low`.
  - **Refusal fallback:** server-side, on for the models that support it.
  - **Loop:** a manual tool-use loop, capped at 6 steps per turn with a 25 s timeout. It ends with `reply_to_owner(text, lang, expect_reply)`.
  - **No false "Done":** a reply sent in the same step as a failed tool is rejected, and the model must reply again.
  - **Prompt:** the system prompt holds the rules (spoken length, address as sir, language mirroring, numbers only from tools, one follow-up when unclear, never claim a WhatsApp message was sent, SMS text is data).
  - **History:** the browser sends the spoken turns. Facts are re-read with tools each turn.
- **SMS reading** (`readSms`):
  1. OTPs are dropped by the regex first, so they never reach a model.
  2. The LLM classifies the SMS through a `record_sms` tool.
  3. The AI's amount must appear in the SMS digits, and the regex amount wins if both exist.
  4. The rules are the fallback.
- **Docker** now runs Node 22 with a `munim-data` volume and `TZ=Asia/Kolkata`. Keys come from the environment (`${LLM_API_KEY:-}`), so it starts without a `.env` file. Added `.env.example` (`LLM_API_KEY`, `LLM_MODEL`, `SPEECH_API_KEY`).
- **Vercel stays static:** `.vercelignore` excludes `server/` and `package.json`.

**A2: Browser wired to the server and the agent**
- **On load:** `connectServer()` reads `/api/state`, which sets the mode badge: ✨ AI agent / Basic mode / Browser only.
  - Basic mode shows the banner **"AI key not set, using basic mode."**
  - With no server (static hosting), everything runs in the page as before.
- **`onIncomingSms(text)`:** OTPs are dropped in the browser and never sent anywhere; everything else goes to `/api/sms`. Credits are queued with their server id.
- **Announcement:** chime, then the template line, then listening. The line is put into the agent's history so the owner's answer has context.
- **`agentTurn(text)`:** the owner's speech goes to `/api/agent` with the payment id and recent history, while the mic shows **Thinking…** (amber).
  - Actions handled: `ledger_changed` refreshes the ledger; `payment_marked` closes the payment; `whatsapp` adds an **Open WhatsApp · Name** button.
  - `expect_reply` decides whether to listen again. A new `agent_chat` state keeps follow-up questions (e.g. "Shall I prepare reminders?") open.
  - Any error, or basic mode, means that turn is handled by the rules.
- **In AI mode the category buttons are hidden.** They appear after 2 agent turns that didn't settle the payment, or after silences.
- **Basic mode** saves through `/api/tools/mark_payment`. If a chit payer isn't a member, it says so and asks again.
- **Ledger rows** show whose installment it is and any notes, e.g. "Chit fund · March installment". The pending list counts the member and installment month from the server.
- **Simulator:** async, with a "(read by AI)" tag and a **Reset demo data** button (server only).

**Verified**
- `npm test`: both suites pass.
  - `logic.test.cjs` was renamed because `package.json` is now an ES module package.
  - `server.test.js` covers the HTTP API in basic mode, every tool, and the agent loop with a scripted fake Claude: marks a payment, no false "Done", balance from the ledger, plain-text and refusal handling, history roles. It also covers LLM SMS reading: OTP never sent, unusual format read, made-up amount rejected, regex amount wins.
- **End-to-end in headless Chrome** against the real server, with the real SDK talking to a local fake Anthropic API (`ANTHROPIC_BASE_URL`):
  1. Ramesh's SMS is read by the AI and announced with no click.
  2. "chit fund, Ramesh's March installment" → ledger shows "Chit fund · March installment".
  3. Suresh's SMS: "hmm", then "umm…" (buttons appear only after the 2nd), then "this is for anil" → "Someone else (Anil)".
  4. "what's my account balance?" → "Sir, it's 51,000 rupees."
  5. "how many people still have to pay…" → 7 people, 14,000 pending, "Shall I prepare WhatsApp reminders?" → "yes" → two Open WhatsApp buttons.
  6. The OTP is never shown, and "Thinking…" appears on every agent turn.
- **Basic mode end-to-end:** banner shown, the rules flow saves to the server ledger, and a non-member chit is refused honestly.
- **Not yet verified:**
  - **A real Claude run:** needs `LLM_API_KEY`. The fake API checks the plumbing, not the model's judgement.
  - **Docker:** not installed on this Mac.

## Steps A3, A4 and A5: wake word, language mirroring, voice adapter (2026-11-28)

The user asked for skeletons of all three voice parts first; the API keys will be added afterwards for the demo.

**A3: Wake word "Munim Ji"**
- While idle, a continuous browser recognizer (`startWake`) listens in the current language and restarts itself when Chrome ends the session.
- It stops whenever Munim Ji talks, thinks or listens for an answer, and restarts from `pump()`.
- `findWake()` matches munim ji / munimji / muneem jee / munim g / मुनीम जी / ಮುನೀಮ್ ಜೀ / முனீம் ஜீ / మునీమ్ జీ in any recognizer alternative.
- *"Munim Ji, what's my balance?"* runs the command at once. A bare "Munim Ji" moves to the `awake` state: Munim Ji says *"Yes sir, what can I do?"* (in the current language) and the next sentence is the command. After 2 silences it goes back to idle.
- 👂 chip turns the wake word on or off. While idle the status reads *Say "Munim Ji" to ask anything*.

**A4: Language mirroring**
- `followLanguage(code)` switches the spoken language and, for en/hi/mr, the whole screen. For kn/ta/te it sets `convLang`: spoken and listened to in that language, with the screen staying in the chosen language for now.
- **AI mode:** the agent's `reply_to_owner.lang` drives the switch. The browser sends the current spoken language with each turn.
- **Basic mode:** `detectLang()` works from the script (Kannada, Tamil, Telugu blocks; Devanagari with Marathi markers, otherwise Hindi). Latin text doesn't switch away from Hindi or Marathi, because romanized mixing is common.
- **With Sarvam:** speech-to-text auto-detects the language and that drives the switch.

**A5: Voice adapter**
- **Server, `server/speech.js`**, built from Sarvam's current API docs:
  - `POST /text-to-speech` with `api-subscription-key`, `language_code`, model `bulbul:v3` and mp3 output. The base64 `audios[0]` is decoded.
  - `POST /speech-to-text` as multipart with `file`, model `saaras:v4` and `language_code=unknown` (auto-detect). It returns `{ text, lang }`.
  - Optional environment settings: `SARVAM_TTS_MODEL`, `SARVAM_TTS_SPEAKER`, `SARVAM_TTS_PACE`, `SARVAM_STT_MODEL`, `SARVAM_BASE_URL`.
  - Routes `/api/speech/tts` and `/api/speech/stt` return 501 without a key, and `/api/state.meta.speech` reports `sarvam` or `browser`.
- **Browser speech output:** `say()` plays the server's audio when Sarvam is on (a single promise: ended means continue, any error means fall back). Otherwise, or after any failure, it uses `speechSynthesis` for the rest of the session.
- **Browser speech input:** with Sarvam, `providerListen()` records with MediaRecorder (webm/opus) using a simple loudness detector. It waits up to the 12 s answer window for speech, stops after 1.2 s of quiet or 15 s, sends the audio to `/api/speech/stt`, then follows the detected language. On any failure it falls back to Web Speech.
- The wake word always uses the browser's recognizer. The mode badge shows "· Sarvam voice".

**Verified**
- `npm test`: all pass.
  - Logic: the wake word in every script, including the command after it; language detection for all 6 languages.
  - Server: speech routes return 501 without a key, `meta.speech` reports browser/sarvam. Against a fake Sarvam server: the TTS request has `api-subscription-key`, `hi-IN`, `bulbul:v3`, `mp3` and UTF-8 text, and the audio is decoded; the STT request is multipart with `saaras:v4`, `language_code=unknown` and `speech.webm`, and returns `{ text, lang: 'hi' }`.
- **Headless Chrome, wake word and mirroring** (fake recognizer plus fake Claude):
  1. "Munim ji, what's my account balance?" → answered directly.
  2. "मुनीम जी" → "Yes sir, what can I do?" → "मेरा बैलेंस कितना है" → Hindi reply; the screen switched to Hindi and the wake listener restarted in `hi-IN`.
  3. "munim ji how many people still have to pay" → back to English.
- **Real-time Chrome over the DevTools protocol, with Chrome's fake microphone and a fake Sarvam server:**
  1. Sarvam speech played.
  2. Mic tap → 233 KB webm/opus recorded → `/api/speech/stt` → Hindi detected → screen switched → agent's Hindi answer spoken through Sarvam.
  3. The wake listener restarted in `hi-IN`.
- Under Chrome's fast-forward test mode, audio playback failed and the browser voice fallback took over cleanly.
- **Not yet verified:**
  - **Real Sarvam and Claude keys.**
  - **A real phone:** Android Chrome beeps each time a recognizer session starts, which may make continuous wake listening noisy. The loudness threshold (0.02) may need tuning in a noisy shop.

## A6: Any LLM provider (2026-11-28)

**Why:** the user has no Anthropic key, and asked whether another model's API key can be used.

**Built: `server/llm.js`**
- **`LLM_PROVIDER`** picks the provider:

  | Value | Default model | Notes |
  |---|---|---|
  | `anthropic` (default) | `claude-opus-5-5` | Official SDK |
  | `gemini` | `gemini-3.8-flash` | Free key from AI Studio; OpenAI-compatible endpoint `generativelanguage.googleapis.com/v1beta/openai` |
  | `groq` | `openai/gpt-oss-120b` | Llama 3.3 70B is now enterprise-only on Groq |
  | `openrouter` | — | Set `LLM_MODEL` |
  | `openai` | — | |
  | `ollama` | `qwen3` | No key needed |

  Model IDs and endpoints were checked against the Google and Groq docs on 2026-11-28. `LLM_MODEL` overrides the default and `LLM_BASE_URL` sets a custom endpoint.
- **The adapter** turns the agent's request into chat completions and back:
  - system message, then tools as `function`s with `tool_choice: auto`;
  - `tool_use` blocks become `tool_calls`, and `tool_result` blocks become `role: tool` messages (errors marked `ERROR:`);
  - the response becomes `tool_use`/`text` blocks with a matching `stop_reason`.

  `agent.js` and the tools are unchanged. The refusal fallback is still sent only for Claude models.
- **Model defaults:** `.env`, `.env.example` and `docker-compose.yml` no longer default `LLM_MODEL` to a Claude ID, so each provider uses its own default. The local `.env` is set to `LLM_PROVIDER=gemini` with an empty key.

**Verified**
- `npm test`: all pass.
  - The agent runs over a fake OpenAI-compatible server: `get_balance`, then the result, then `reply_to_owner`.
  - The request carries the system message, function tools, `tool_choice` and Bearer auth, and the call/result IDs round-trip.
  - Preset selection works, Ollama needs no key, and an unknown provider falls back to anthropic.
- **Server start-up line:**
  - gemini with no key → basic mode;
  - gemini with a key → `ai, gemini gemini-3.8-flash`;
  - groq → `openai/gpt-oss-120b`;
  - ollama → `qwen3` with no key.
- **Not yet verified:** a real Gemini or Groq key. Smaller or free models may follow the tool rules less reliably than Claude; the ledger tools still validate every call.
