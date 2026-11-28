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
