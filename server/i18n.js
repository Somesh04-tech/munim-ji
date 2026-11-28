// Server-side text that must be in the owner's language (the browser holds the rest).
const fmt = n => Number(n).toLocaleString('en-IN');

const REMINDER = {
  en: (first, amt) => `Namaskar ${first}, this month's chit amount of Rs ${amt} is pending. Please pay when convenient. Thank you.`,
  hi: (first, amt) => `नमस्कार ${first} जी, इस महीने की चिट की रकम रु. ${amt} बाकी है। सुविधा अनुसार भर दीजिए। धन्यवाद।`,
  mr: (first, amt) => `नमस्कार ${first}, या महिन्याची भिशीची रक्कम रु. ${amt} बाकी आहे. सोयीनुसार भरावी. धन्यवाद.`,
  kn: (first, amt) => `ನಮಸ್ಕಾರ ${first}, ಈ ತಿಂಗಳ ಚೀಟಿ ಮೊತ್ತ ರೂ. ${amt} ಬಾಕಿ ಇದೆ. ಅನುಕೂಲವಾದಾಗ ಪಾವತಿಸಿ. ಧನ್ಯವಾದಗಳು.`,
  ta: (first, amt) => `வணக்கம் ${first}, இந்த மாத சீட்டுத் தொகை ரூ. ${amt} நிலுவையில் உள்ளது. வசதியான போது செலுத்தவும். நன்றி.`,
  te: (first, amt) => `నమస్కారం ${first}, ఈ నెల చిట్టీ మొత్తం రూ. ${amt} బాకీ ఉంది. వీలైనప్పుడు చెల్లించండి. ధన్యవాదాలు.`,
};

export const LANGS = ['en', 'hi', 'mr', 'kn', 'ta', 'te'];
export const LANG_NAMES = { en: 'English', hi: 'Hindi', mr: 'Marathi', kn: 'Kannada', ta: 'Tamil', te: 'Telugu' };

export function reminderText(lang, first, amount) {
  return (REMINDER[lang] || REMINDER.en)(first, fmt(amount));
}
