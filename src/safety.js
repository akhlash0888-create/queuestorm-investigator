import { includesAny } from "./utils.js";

export const detectSafetyRisk = (text = "") => {
  const credentialKeywords = [
    "otp",
    "pin",
    "password",
    "passcode",
    "verification code",
    "security code",
    "one time password",
    "share otp",
    "share pin",
    "ওটিপি",
    "পিন",
    "পাসওয়ার্ড",
    "পাসওয়ার্ড",
    "ভেরিফিকেশন কোড",
    "সিকিউরিটি কোড",
    "ওটিপি চেয়েছে",
    "ওটিপি চেয়েছে",
    "পিন চেয়েছে",
    "পিন চেয়েছে"
  ];

  const scamKeywords = [
    "scam",
    "fraud",
    "phishing",
    "fake",
    "unknown number",
    "account block",
    "account blocked",
    "blocked",
    "link",
    "click",
    "caller",
    "called me",
    "someone called",
    "account will be blocked",
    "ভুয়া",
    "ভুয়া",
    "প্রতারক",
    "প্রতারণা",
    "স্ক্যাম",
    "ফিশিং",
    "লিংক",
    "লিঙ্ক",
    "ক্লিক",
    "অ্যাকাউন্ট বন্ধ",
    "একাউন্ট বন্ধ",
    "অজানা নম্বর",
    "ফোন করেছে",
    "কল করেছে",
    "বিকাশ থেকে বলছে",
    "অ্যাকাউন্ট ব্লক",
    "একাউন্ট ব্লক"
  ];

  const hasCredentialRisk = includesAny(text, credentialKeywords);
  const hasScamRisk = includesAny(text, scamKeywords);

  return {
    isPhishing: hasCredentialRisk || hasScamRisk,
    reasonCodes: [
      ...(hasCredentialRisk ? ["credential_request_detected"] : []),
      ...(hasScamRisk ? ["social_engineering_signal"] : [])
    ]
  };
};