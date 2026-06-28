import type { Locale } from "@/lib/i18n/config";
import type { Doctor, Hospital, Lab } from "@/lib/store/hospital-store";
import type { Appointment } from "@/lib/store/patient-store";

// Voice "help desk": answers factual questions about doctor availability,
// hospital/lab addresses & phone, where to get a test, and the user's next
// appointment — straight from the in-app data, spoken back in their language.
// Returns a spoken answer string, or null if it isn't a help-desk question
// (caller then falls back to the AI assistant).

type Data = {
  doctors: Doctor[];
  hospitals: Hospital[];
  labs: Lab[];
  appointments: Appointment[];
};

const norm = (s: string) => s.toLowerCase().trim();

// Localized sentence templates (data values stay as-is).
const T = {
  docAvailable: {
    en: (n: string, d: string) => `${n} (${d}) is available today. You can book an appointment.`,
    te: (n: string, d: string) => `${n} (${d}) ఈ రోజు అందుబాటులో ఉన్నారు. మీరు అపాయింట్‌మెంట్ బుక్ చేసుకోవచ్చు.`,
    hi: (n: string, d: string) => `${n} (${d}) आज उपलब्ध हैं। आप अपॉइंटमेंट बुक कर सकते हैं।`,
    ta: (n: string, d: string) => `${n} (${d}) இன்று கிடைக்கிறார். நீங்கள் சந்திப்பு பதிவு செய்யலாம்.`,
    kn: (n: string, d: string) => `${n} (${d}) ಇಂದು ಲಭ್ಯವಿದ್ದಾರೆ. ನೀವು ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಬಹುದು.`,
  },
  docUnavailable: {
    en: (n: string, d: string) => `${n} (${d}) is not available today.`,
    te: (n: string, d: string) => `${n} (${d}) ఈ రోజు అందుబాటులో లేరు.`,
    hi: (n: string, d: string) => `${n} (${d}) आज उपलब्ध नहीं हैं।`,
    ta: (n: string, d: string) => `${n} (${d}) இன்று கிடைக்கவில்லை.`,
    kn: (n: string, d: string) => `${n} (${d}) ಇಂದು ಲಭ್ಯವಿಲ್ಲ.`,
  },
  docList: {
    en: (l: string) => `Available doctors: ${l}.`,
    te: (l: string) => `అందుబాటులో ఉన్న వైద్యులు: ${l}.`,
    hi: (l: string) => `उपलब्ध डॉक्टर: ${l}।`,
    ta: (l: string) => `கிடைக்கும் மருத்துவர்கள்: ${l}.`,
    kn: (l: string) => `ಲಭ್ಯವಿರುವ ವೈದ್ಯರು: ${l}.`,
  },
  docNone: {
    en: () => `No doctors are available right now.`,
    te: () => `ప్రస్తుతం వైద్యులు ఎవరూ అందుబాటులో లేరు.`,
    hi: () => `अभी कोई डॉक्टर उपलब्ध नहीं है।`,
    ta: () => `இப்போது மருத்துவர்கள் யாரும் கிடைக்கவில்லை.`,
    kn: () => `ಸದ್ಯ ಯಾವುದೇ ವೈದ್ಯರು ಲಭ್ಯವಿಲ್ಲ.`,
  },
  address: {
    en: (n: string, a: string, p: string) => `${n} is at ${a}. Phone ${p}.`,
    te: (n: string, a: string, p: string) => `${n} చిరునామా: ${a}. ఫోన్ ${p}.`,
    hi: (n: string, a: string, p: string) => `${n} का पता ${a} है। फ़ोन ${p}।`,
    ta: (n: string, a: string, p: string) => `${n} முகவரி: ${a}. தொலைபேசி ${p}.`,
    kn: (n: string, a: string, p: string) => `${n} ವಿಳಾಸ: ${a}. ಫೋನ್ ${p}.`,
  },
  testAt: {
    en: (t: string, n: string, a: string) => `${t} is available at ${n}, ${a}.`,
    te: (t: string, n: string, a: string) => `${t} ${n} వద్ద అందుబాటులో ఉంది, ${a}.`,
    hi: (t: string, n: string, a: string) => `${t} ${n} पर उपलब्ध है, ${a}।`,
    ta: (t: string, n: string, a: string) => `${t} ${n} இல் கிடைக்கிறது, ${a}.`,
    kn: (t: string, n: string, a: string) => `${t} ${n} ನಲ್ಲಿ ಲಭ್ಯವಿದೆ, ${a}.`,
  },
  nextAppt: {
    en: (dn: string, d: string, s: string) => `Your next appointment is with ${dn} on ${d} at ${s}.`,
    te: (dn: string, d: string, s: string) => `మీ తదుపరి అపాయింట్‌మెంట్ ${dn} తో ${d} న ${s} కి ఉంది.`,
    hi: (dn: string, d: string, s: string) => `आपका अगला अपॉइंटमेंट ${dn} के साथ ${d} को ${s} बजे है।`,
    ta: (dn: string, d: string, s: string) => `உங்கள் அடுத்த சந்திப்பு ${dn} உடன் ${d} அன்று ${s} மணிக்கு.`,
    kn: (dn: string, d: string, s: string) => `ನಿಮ್ಮ ಮುಂದಿನ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ${dn} ಜೊತೆ ${d} ರಂದು ${s} ಕ್ಕೆ ಇದೆ.`,
  },
  noAppt: {
    en: () => `You have no upcoming appointments.`,
    te: () => `మీకు రాబోయే అపాయింట్‌మెంట్‌లు లేవు.`,
    hi: () => `आपका कोई आगामी अपॉइंटमेंट नहीं है।`,
    ta: () => `உங்களுக்கு வரவிருக்கும் சந்திப்புகள் இல்லை.`,
    kn: () => `ನಿಮಗೆ ಮುಂಬರುವ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್‌ಗಳಿಲ್ಲ.`,
  },
};

// Intent keyword sets (English + native cues).
const AVAIL = ["available", "availability", "free", "on duty", "అందుబాటు", "उपलब्ध", "கிடைக்க", "ಲಭ್ಯ"];
const ADDR = ["address", "where is", "where's", "located", "location", "reach", "directions to", "phone", "number", "contact", "చిరునామా", "ఎక్కడ", "पता", "कहाँ", "முகவரி", "எங்கே", "ವಿಳಾಸ", "ಎಲ್ಲಿ"];
const APPT = ["my appointment", "next appointment", "when is my", "upcoming appointment", "నా అపాయింట్‌మెంట్", "मेरा अपॉइंटमेंट", "என் சந்திப்பு", "ನನ್ನ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್"];

export function answerHelpQuery(transcript: string, locale: Locale, data: Data): string | null {
  const q = norm(transcript);
  if (!q) return null;
  const has = (arr: string[]) => arr.some((k) => q.includes(norm(k)));

  // --- My next appointment ---
  if (has(APPT)) {
    const a = data.appointments[0];
    if (!a) return T.noAppt[locale]();
    return T.nextAppt[locale](a.doctorName, new Date(a.dateISO).toLocaleDateString(), a.slot);
  }

  // --- Doctor availability ---
  if (has(AVAIL) || q.includes("doctor")) {
    // Specific doctor mentioned? Match by any name token (>2 chars).
    const named = data.doctors.find((d) =>
      d.name.toLowerCase().split(/\s+/).some((tok) => tok.length > 2 && q.includes(tok))
    );
    if (named) {
      return named.available
        ? T.docAvailable[locale](named.name, named.department)
        : T.docUnavailable[locale](named.name, named.department);
    }
    if (has(AVAIL)) {
      const avail = data.doctors.filter((d) => d.available);
      if (avail.length === 0) return T.docNone[locale]();
      const list = avail.map((d) => `${d.name} (${d.department})`).join(", ");
      return T.docList[locale](list);
    }
  }

  // --- Address / phone of a hospital or lab, or where to get a test ---
  if (has(ADDR)) {
    const hospital = data.hospitals.find((h) => q.includes(h.name.toLowerCase()) || h.name.toLowerCase().split(/\s+/).some((tok) => tok.length > 3 && q.includes(tok)));
    if (hospital) return T.address[locale](hospital.name, `${hospital.address}, ${hospital.city}`, hospital.phone);

    const lab = data.labs.find((l) => q.includes(l.name.toLowerCase()) || (l.tests ?? []).some((tst) => q.includes(tst.toLowerCase())));
    if (lab) {
      const test = (lab.tests ?? []).find((tst) => q.includes(tst.toLowerCase()));
      if (test) return T.testAt[locale](test, lab.name, lab.address ?? "");
      return T.address[locale](lab.name, lab.address ?? "", lab.phone ?? "");
    }
  }

  // --- Where can I get <test> (without the word "address") ---
  const testLab = data.labs.find((l) => (l.tests ?? []).some((tst) => q.includes(tst.toLowerCase())));
  if (testLab && (q.includes("test") || q.includes("where") || q.includes("get"))) {
    const test = (testLab.tests ?? []).find((tst) => q.includes(tst.toLowerCase()))!;
    return T.testAt[locale](test, testLab.name, testLab.address ?? "");
  }

  return null; // not a help-desk question → let the AI assistant answer
}
