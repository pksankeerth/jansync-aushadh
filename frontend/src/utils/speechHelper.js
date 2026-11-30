/**
 * Web Speech API Voice Readout Helper for JanSync Aushadh
 */

export function isSpeechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopSpeaking() {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakMedicineExplanation({ brandName, genericName, saltName, strength, mrp, price, lang = "English" }) {
  if (!isSpeechSupported()) {
    console.warn("Web Speech API not supported in this browser.");
    return;
  }

  stopSpeaking();

  let text = "";
  let langCode = "en-IN";

  if (lang === "हिन्दी") {
    langCode = "hi-IN";
    text = `जनसिंक औषध विवरण: ब्रांडेड दवा ${brandName} में सक्रिय सॉल्ट ${saltName} ${strength} है। इसकी सूचीबद्ध एमआरपी ₹${mrp} है। इसका जन औषधि जेनेरिक विकल्प ${genericName || "उपलब्ध"} ₹${price || ""} में उपलब्ध है। कृपया डॉक्टर से पुष्टि करें।`;
  } else if (lang === "ಕನ್ನಡ") {
    langCode = "kn-IN";
    text = `ಜನ್‌ಸಿಂಕ್ ಮಾಹಿತಿ: ಬ್ರ್ಯಾಂಡೆಡ್ ಔಷಧ ${brandName} ಇದರಲ್ಲಿ ${saltName} ${strength} ಸಾಲ್ಟ್ ಇದೆ. ಇದರ ಬೆಲೆ ₹${mrp}. ಇದರ ಜನೌಷಧಿ ಪರ್ಯಾಯ ₹${price || ""} ದರದಲ್ಲಿ ಲಭ್ಯವಿದೆ. ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ.`;
  } else if (lang === "తెలుగు") {
    langCode = "te-IN";
    text = `జన్‌సింక్ సమాచారం: బ్రాండెడ్ మందు ${brandName} లో ${saltName} ${strength} ఉంది. దీని ధర ₹${mrp}. జన్ ఔషధి ప్రత్యామ్నాయం ₹${price || ""} కి లభిస్తుంది.`;
  } else {
    // English default
    langCode = "en-IN";
    text = `JanSync medicine explanation: The branded drug ${brandName} contains active ingredient ${saltName} ${strength}, with listed MRP of ₹${mrp}. A potential Jan Aushadhi generic equivalent is listed at ₹${price || ""}. Consult a qualified doctor or pharmacist before substituting.`;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = langCode;
  utterance.rate = 0.95; // Clear pace

  // Select voice matching language if available
  const voices = window.speechSynthesis.getVoices();
  const matchedVoice = voices.find((v) => v.lang === langCode || v.lang.startsWith(langCode.slice(0, 2)));
  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }

  window.speechSynthesis.speak(utterance);
}
