// Rules for reading bank SMS. Used on their own in basic mode, and as the safety net for the LLM parser:
// OTPs are dropped here before any model sees them, and the amount is checked against the SMS digits.

export const isOtp = text => /\bOTP\b/i.test(text);

export function titleCase(s) {
  return String(s).toLowerCase().replace(/\s+/g, ' ').trim().replace(/(^|\s)(\p{L})/gu, (m, sp, ch) => sp + ch.toUpperCase());
}

function parseCredit(raw) {
  const a = raw.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!a) return null;
  const amount = Math.round(parseFloat(a[1].replace(/,/g, '')));
  let name = null;
  const paren = raw.match(/\(([A-Z][A-Z .]{2,})\)/);
  if (paren) name = paren[1];
  if (!name) {
    const fb = raw.match(/\b(?:from|by)\s+([A-Z]{2,}(?:\s+[A-Z]{2,})*)/);
    if (fb) name = fb[1];
  }
  if (!name || !amount) return null;
  return { amount, name: titleCase(name) };
}

/** { kind: 'credit', amount, name } or { kind: 'ignored', reason: 'otp'|'debit'|'not_credit'|'unrecognised' } */
export function classifySms(raw) {
  const t = String(raw || '');
  if (isOtp(t)) return { kind: 'ignored', reason: 'otp' };
  if (/\b(debited|spent|withdrawn|paid to|purchase)\b/i.test(t)) return { kind: 'ignored', reason: 'debit' };
  if (!/\b(credited|received|deposited)\b/i.test(t)) return { kind: 'ignored', reason: 'not_credit' };
  const p = parseCredit(t);
  if (!p) return { kind: 'ignored', reason: 'unrecognised' };
  return { kind: 'credit', amount: p.amount, name: p.name };
}

/** "Avl Bal Rs 50,000.00" style balance in the SMS, if any. */
export function availableBalance(raw) {
  const m = String(raw).match(/(?:avl\.?\s*bal|available\s+balance|bal)[^\d₹]{0,12}(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i);
  return m ? Math.round(parseFloat(m[1].replace(/,/g, ''))) : null;
}

/** Every amount written in the SMS, so an LLM-read amount can be checked against the real digits. */
export function amountsInText(raw) {
  return [...String(raw).matchAll(/(\d[\d,]*(?:\.\d{1,2})?)/g)].map(m => Math.round(parseFloat(m[1].replace(/,/g, ''))));
}
