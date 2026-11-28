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
