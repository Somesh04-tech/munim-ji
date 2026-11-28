# Munim Ji: Project Brief

Hackathon prototype for the Wispr Flow hackathon (voice-first app for people in India).
Build a working prototype from this brief. Before writing code, confirm your plan in 5 lines or fewer, then build step by step in the order given under "Build order".

## Problem

Small business owners in India (chit fund / bhishi / chitti / seettu organizers, tiffin services, shopkeepers, tailors) track money by hand. When a payment arrives they scroll through bank SMS or the banking app to see who paid, copy it into a diary, and ask a child or neighbour to send WhatsApp reminders to people who have not paid. Payments go unrecorded and reminders go out late.

## Users

- Typically aged 45-60, speak mainly their home language (Marathi, Hindi, Kannada, Tamil or Telugu), often mixed with English words such as "payment" and "balance". They avoid typing.
- They use the phone in a noisy shop or kitchen, hands busy, screen at arm's length.
- Voice is the core of the product, not a feature on top. Typing into apps and sheets is exactly what they avoid today.

## Languages

Marathi, Hindi, Kannada, Tamil, Telugu, English (Indian accents).

- First screen: six large buttons in their own scripts (मराठी, हिन्दी, ಕನ್ನಡ, தமிழ், తెలుగు, English). The user taps one or says the language name. Remember the choice.
- Use the browser Web Speech API for recognition (mr-IN, hi-IN, kn-IN, ta-IN, te-IN, en-IN) and speech synthesis for replies.
- All spoken replies and on-screen text use the chosen language.

## Voice flow (most important part)

1. A "Simulate incoming SMS" button offers five sample bank messages, for example "Rs 2000 credited to A/c XX1234 from RAMESH PATIL via UPI". Any message containing "OTP" is ignored and never shown.
2. The app extracts amount and sender and speaks: "Ramesh Patil sent 2,000 rupees. Is this chit fund, personal, or for someone else?"
3. The owner answers by voice: "Chit fund", "Personal", or "Send to Sunil".
4. The app repeats back ("Saving 2,000 from Ramesh as chit fund. Correct?") and waits for yes or no in any supported language (yes: ho, haan, aamaam, avunu, houdu; no: nahi, illa, kadhu).
5. On yes, a row (date, name, amount, category) appears in an on-screen ledger table, exportable as CSV.
6. The owner asks "Who hasn't paid this month?" The app compares the ledger with 8 pre-loaded sample members (names from different regions) and speaks the pending names.
7. The owner says "Remind them." The app asks "Send a reminder to 4 people?" On yes, it opens a pre-filled WhatsApp wa.me link for each pending member, one at a time, so the owner only taps Send.
8. The owner asks "How much came in?" and hears the total and per-category totals.

## What the product says and shows back

- Every spoken reply is also shown as large text in short sentences, in the user's script.
- Always confirm before saving or sending anything.
- After saving: green tick and the new ledger row.
- Show a live transcript of what was heard so mistakes are visible.
- Reminder message in all six languages: a greeting (Namaskar / Vanakkam / Namaskaram / Namaskara), then "this month's chit amount of Rs [amount] is pending, please pay when convenient, thank you."

## Noise, accents, mixed languages and misheard input

- Speech recognition handles one language at a time, so listen in the chosen language. If it fails twice, or the user says "change language", show the six language buttons. Also retry once with en-IN, since users mix in English words.
- If the device has no voice for the chosen language, show the reply as text in that script and play a short chime instead of speaking in the wrong language.
- If confidence is low or nothing is heard, say "I could not hear that, please say it again" and show a large Retry button. After two failures, show three big tappable buttons (Chit fund / Personal / Someone else).
- Accept spoken numbers as digits or words in each language. If the spoken amount differs from the SMS amount, trust the SMS and say so.
- Keep a synonym list per language for categories (bhishi, chit, chitti, seettu, personal, swantha, sondha).
- Names in SMS are in English letters but may be spoken in a native script or accent. Match fuzzily and ask "Did you mean Venkatesh Reddy?" instead of guessing.
- If the request is unclear or unrelated, say "I can help with payments, who has not paid, reminders and totals", then listen again.
- Never save a row or open a WhatsApp message without an explicit yes.
- If the browser lacks speech recognition, show a clear message and a text input fallback.

## Build constraints

- Mobile-first single-page web app, no backend, data in local state. Prefer one self-contained HTML file.
- One large microphone button, large text, no menus.
- Include the sample SMS messages and 8 sample members so the demo works immediately.
- Bank SMS is simulated. A real Android app would read SMS with permission, which is out of scope for this prototype.
- WhatsApp reminders use pre-filled wa.me links, not the paid API, and the owner taps Send.
- Keep all spoken text, yes/no words and category synonyms in one language table (one object per language), separate from the logic.
- Include a typed "test mode" text box that feeds the same logic as speech, for debugging.
- Best tested in Chrome on Android over HTTPS, which has the best recognition for Indian languages.

## Build order

1. Skeleton: mic button, English recognition, speech replies, ledger table.
2. Simulated SMS and parsing (amount, sender, OTP filter).
3. Voice confirm and save to ledger; "who hasn't paid" and totals.
4. WhatsApp reminder links.
5. Error handling and fallbacks.
6. Add the other languages one at a time, starting with Marathi and Hindi.

The voice flow is weighted most in scoring, then error handling, then how buildable it is. Make steps 1 to 3 solid before polishing.

## Success targets (pilot targets, not measured results)

- Recording a payment by voice in under 15 seconds.
- At least 95% of credited payments logged the same day.
- Fewer than 2 wrong entries per 100.
- At least 70% of pilot owners work independently, without asking family for help, within a week.

## Main risk

Speech recognition in noisy places and with regional accents can mishear names or categories, and a wrong entry in a money record erodes trust. Mitigations: explicit spoken confirmation before every save or send, SMS amount over spoken amount, and tap-button fallbacks.

## Working rules

- Name the app "Munim Ji" everywhere (UI, title, file names).
- Confirm the plan briefly, then build one step at a time and tell me how to test each step.
- Commit or save a working version after each step before moving on.
