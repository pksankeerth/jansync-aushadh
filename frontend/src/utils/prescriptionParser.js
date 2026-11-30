/**
 * prescriptionParser.js
 * Deterministic clinical parser for prescription OCR text.
 * Strips clinic noise, headers, list numbers, dosage form prefixes,
 * separates dosing schedule metadata into badges, and cleans redundant unit words.
 */

// Regex patterns to identify non-medicine clinical boilerplate lines
const BOILERPLATE_PATTERNS = [
  /^(?:dr\.?|doctor|clinic|hospital|tel\b|phone|fax|email|patient|name\s*:|age\s*:|gender|sex|wt\s*:|weight|bp\s*:|pulse|date\s*:|reg\s*(?:no|\.?)|rx\b|℞|r\/)/i,
  /\b(?:mbbs|md|ms|dnb|bams|bhms|frcs|mrcp|consultant|physician|surgeon|pediatrician|cardiologist|dermatologist|gynecologist|general\s+practitioner)\b/i,
  /\b(?:clinic|hospital|nursing\s*home|health\s*centre|medical\s*centre|laboratory|pathology|diagnostic|pharmacy)\b/i,
  /\b(?:blood\s*test|x-ray|ultrasound|ecg|cbc|lft|kft|urine\s*routine|investigations?|diagnosis|chief\s*complaint)\b/i,
  /\b(?:review\s*after|follow\s*up|drink\s*plenty|bed\s*rest|diet\s*chart|avoid\s*oily|referred\s*to)\b/i
];

// Valid short pharmaceutical acronyms and modifiers
const KNOWN_VALID_SHORT = new Set([
  "SP", "SR", "PR", "XP", "D3", "CV", "CR", "XR", "MR", "XL", "DS", "DSR",
  "EC", "ER", "LA", "OD", "BD", "HS", "PLUS", "FORTE", "ML", "MG", "GM", "IU", "MCG"
]);

/**
 * Rejects noisy Tesseract hallucinations:
 * - Lines > 5 words
 * - Lines with > 35% 1-2 character fragments (e.g. "Avviste We Sw W", "A Wee An Uie Sher No Tra")
 * - Single letter/short garbage words or 'NONE'
 */
export function isHallucinationLine(text) {
  if (!text || typeof text !== "string") return true;
  const clean = text.trim();
  if (!clean || clean.length < 2) return true;
  if (clean.toUpperCase() === "NONE") return true;

  // Standalone symbols or numbers
  if (/^[\d\s.,\-_*#/\\:;()]+$/.test(clean)) return true;

  const words = clean.split(/\s+/).filter(Boolean);
  // Prescription medicine brand names are concise (typically 1-4 words)
  if (words.length > 5) return true;

  if (words.length >= 2) {
    const shortFragments = words.filter((w) => {
      // Numbers or strength/volumes (e.g. 40, 650, 10, 5ml, 500mg, 60k)
      if (/^\d+(?:mg|gm|g|ml|mcg|iu|k)?$/i.test(w)) return false;
      const letters = w.replace(/[^a-zA-Z]/g, "");
      if (!letters) return false;
      // Valid pharmaceutical acronyms (e.g. XP, D3, SR, ML, MG)
      if (KNOWN_VALID_SHORT.has(letters.toUpperCase())) return false;
      return letters.length >= 1 && letters.length <= 2;
    });

    if (shortFragments.length / words.length > 0.35) {
      return true;
    }
  } else if (words.length === 1) {
    const letters = words[0].replace(/[^a-zA-Z0-9]/g, "");
    if (letters.length < 3 && !KNOWN_VALID_SHORT.has(letters.toUpperCase())) {
      return true;
    }
  }

  return false;
}

/**
 * Checks if a line is clinical boilerplate or clinic header/footer
 */
export function isBoilerplateLine(line) {
  if (!line || typeof line !== "string") return true;
  const trimmed = line.trim();
  if (trimmed.length < 2) return true;
  if (trimmed.toUpperCase() === "NONE") return true;

  // Standalone symbols or numbers
  if (/^[\d\s.,\-_*#/\\:;()]+$/.test(trimmed)) return true;

  for (const pattern of BOILERPLATE_PATTERNS) {
    if (pattern.test(trimmed)) {
      // If line contains a dosage frequency like '1-0-1' or 'tab', it might have prescription content on the same line,
      // but if it matches hospital name, doctor title, or headers without medicine keywords, strip it.
      if (!/\b(?:tab|cap|syr|mg|1-0-1|1-0-0|0-0-1|1-1-1|bd|od|tds)\b/i.test(trimmed)) {
        return true;
      }
    }
  }

  // If the line has NO prescription schedule, dosage form, or clinical marker, check if it's a hallucination line
  const hasPrescriptionMarker = /\b(?:tab|cap|syr|syp|inj|drops?|spray|oint|cream|gel|susp|mg|gm|g|ml|mcg|iu|1-0-1|1-0-0|0-0-1|0-1-0|1-1-1|bd|od|tds|qid|hs|sos|stat|prn|for\s+\d+|for\s+[a-z]+|\d+\s*(?:days?|weeks?|months?))\b/i.test(trimmed);

  if (!hasPrescriptionMarker && isHallucinationLine(trimmed)) {
    return true;
  }

  return false;
}

/**
 * Parses an individual prescription line into a clean medicine name and schedule metadata
 */
export function parsePrescriptionLine(line, index = 0) {
  if (!line || typeof line !== "string") return null;
  let text = line.trim();

  if (isBoilerplateLine(text)) return null;

  // 1. Strip leading OCR noise pipes, slashes, or symbols before list numbers
  text = text.replace(/^[|/\\!Il•*—\-:\s]+/, "");

  // Strip list numbering like '1.', '1)', '[1]', '1 -', '2)', 'I)', etc.
  text = text.replace(/^(?:(?:\[?[0-9Il]{1,2}[.)\]\-:]|\*|•|[-—]|rx\b[:.]?|℞|r\/)\s*)+/i, "").trim();

  // Strip leftover leading pipes/slashes/dashes
  text = text.replace(/^[|/\\!Il•*—\-:\s]+/, "").trim();

  // 2. Strip leading dosage-form prefixes (including Indian clinical shorthand like T., C., Syp.):
  // e.g. "Tab.", "Tab", "Tablet", "Cap.", "Cap", "Capsule", "Syr.", "Syrup", "Inj.", "Drops", "T.", "C."
  const dosageFormPrefixRegex = /^(?:(?:tab(?:let)?|cap(?:sule)?|syr(?:up)?|syp|inj(?:ection)?|drops?|oint(?:ment)?|gel|cream|susp(?:ension)?|lotion|spray|respule|inhaler|[tc])\.?\s+)+/i;
  text = text.replace(dosageFormPrefixRegex, "").trim();

  // Strip empty or orphaned parentheses: (), ( )
  text = text.replace(/\(\s*\)/g, " ");

  if (text.length < 2) return null;

  let frequency = "";
  let duration = "";
  let timing = "";

  // 3. Extract Timing Notes
  // e.g. (before breakfast), (after food), (bedtime ), bedtime, empty stomach, etc.
  const timingPatterns = [
    /\(\s*(?:before|after|with)\s+(?:food|meals?|breakfast|lunch|dinner)\s*\)/i,
    /\(\s*(?:bedtime|empty\s+stomach|at\s+night)\s*\)/i,
    /\b(?:before|after|with)\s+(?:food|meals?|breakfast|lunch|dinner)\b/i,
    /\b(?:at\s+bedtime|empty\s+stomach|at\s+night|morning\s+before\s+food)\b/i,
    /\b(?:bedtime|hs)\b/i
  ];
  for (const pat of timingPatterns) {
    const match = text.match(pat);
    if (match) {
      timing = match[0].replace(/[()]/g, "").trim().toLowerCase();
      text = text.replace(match[0], " ");
      break;
    }
  }

  // Strip any empty parentheses left behind after removing timing
  text = text.replace(/\(\s*\)/g, " ");

  // 4. Extract Duration Patterns
  // e.g. "for 1 week", "for 5 days", "x 5 days", "x 10d", "for 1 month", "| Week", "l Week", "1 Week"
  const durationPatterns = [
    /\b(?:for\s+)([|lI1\d]+\s*(?:days?|weeks?|months?|d|w|m))\b/i,
    /(?:^|\s+)([|lI1\d]+\s*(?:week|month|day)s?)(?=\s+|$)/i,
    /\bx\s*([|lI1\d]+\s*(?:days?|weeks?|months?|d|w|m)?)\b/i,
    /\b(\d+\s*(?:days|weeks|months))\b/i
  ];
  for (const pat of durationPatterns) {
    const match = text.match(pat);
    if (match) {
      let durText = (match[1] || match[0]).trim();
      // Normalize '| Week' -> '1 week', 'x 10d' -> '10 days', 'for 5 days' -> '5 days'
      let cleanDur = durText.replace(/^[|lI](\s*)/i, "1$1").replace(/^(?:for|x)\s*/i, "").trim();
      if (/^\d+\s*d$/i.test(cleanDur)) cleanDur = cleanDur.replace(/d$/i, " days");
      else if (/^\d+\s*w$/i.test(cleanDur)) cleanDur = cleanDur.replace(/w$/i, " weeks");
      else if (/^\d+\s*m$/i.test(cleanDur)) cleanDur = cleanDur.replace(/m$/i, " months");
      duration = cleanDur;
      text = text.replace(match[0], " ");
      break;
    }
  }

  // 5. Extract Frequency Patterns
  // e.g. 1-0-1, 0-0-1, 1-0-0, 1-1-1, OD, BD, TDS, QID, HS, SOS, STAT, 1 spray twice a day, once daily, etc.
  const frequencyPatterns = [
    /\b[012](?:[\-\/][012]){2,3}\b/,
    /\b(?:od|bd|bid|tds|tid|qid|sos|stat|prn)\b/i,
    /\b(?:once|twice|thrice)\s+(?:daily|a\s+day|weekly)\b/i,
    /\b\d+\s*(?:spray|puff|drop|tablet|capsule|tab|cap)s?\s+(?:once|twice|thrice|\d+\s*times)\s+(?:daily|a\s+day)\b/i
  ];
  for (const pat of frequencyPatterns) {
    const match = text.match(pat);
    if (match) {
      frequency = match[0].trim().toUpperCase();
      text = text.replace(match[0], " ");
      break;
    }
  }

  // 6. Clean redundant dosing quantities, unit counts, and duration tokens
  // Strip delivery unit counts like '1 spray', '2 puffs', '1 tab', '1 cap', '2 drops', '5 ml', '5ml'
  text = text.replace(/\b\d+\s*(?:spray|puff|drop|tablet|capsule|tab|cap|tsp|tbsp|ml)s?\b/i, " ");

  // Remove leftover duration markers like isolated 'x' or 'for'
  text = text.replace(/\b(?:for|x)\b/i, " ");

  // Clean redundant unit words when attached to brand numbers:
  // "pantocid 40 mg" -> "Pantocid 40"
  // "dolo 650 mg" -> "Dolo 650"
  // "cepodem xp 325 mg" -> "Cepodem XP 325"
  text = text.replace(/\b(\d+)\s*(?:mg|gm|g|mcg|iu)\b/i, "$1");

  // Strip standalone trailing single-digit dose quantities after strength numbers:
  // e.g. "Dolo 650 1" -> "Dolo 650", "Pantocid 40 1" -> "Pantocid 40"
  text = text.replace(/(\b\d{2,4})\s+[1-9]\b(?=\s*$)/, "$1");

  // Also strip any standalone trailing '1' or '2' at the very end
  text = text.replace(/\s+[1-9]\s*$/, "");

  // Clean remaining empty parens or stray pipe/slashes
  text = text.replace(/\(\s*\)/g, " ");
  text = text.replace(/[|/\\_]+/g, " ");

  // Remove trailing and leading punctuation / hyphens
  text = text.replace(/^[\s\-_,.:;]+|[\s\-_,.:;]+$/g, "").trim();
  // Collapse whitespace
  text = text.replace(/\s{2,}/g, " ").trim();

  if (text.length < 2 || isHallucinationLine(text)) return null;

  // Title-case or format medicine name nicely:
  const formattedName = formatMedicineName(text);
  if (isHallucinationLine(formattedName)) return null;

  // Construct readable schedule string
  const scheduleSegments = [];
  if (frequency) scheduleSegments.push(frequency);
  if (duration) scheduleSegments.push(duration);
  if (timing) scheduleSegments.push(timing);

  const scheduleBadge = scheduleSegments.join(" · ");

  return {
    id: `med_${index}_${Date.now()}`,
    raw: line.trim(),
    medicineName: formattedName,
    schedule: scheduleBadge,
    frequency,
    duration,
    timing
  };
}

/**
 * Capitalizes medicine name intelligently (preserves common acronyms and hyphenated suffixes like Pan-D)
 */
export function formatMedicineName(name) {
  if (!name) return "";
  let cleanName = name.replace(/\bPAND\b/gi, "Pan-D");
  const ACRONYMS = new Set(["SP", "SR", "PR", "DSR", "XP", "D3", "PLUS", "XR", "CR", "CV", "MR", "60K"]);

  function formatSegment(token) {
    if (token.toUpperCase() === "PAND") return "Pan-D";
    if (token.includes("-")) {
      return token.split("-").map(formatSegment).join("-");
    }
    const upper = token.toUpperCase();
    if (ACRONYMS.has(upper) || (/^[A-Z0-9]+$/.test(token) && token.length <= 4 && /\d/.test(token))) {
      return upper;
    }
    // Single letter after hyphen like 'D' in 'Pan-D'
    if (token.length === 1) {
      return token.toUpperCase();
    }
    return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
  }

  return cleanName
    .split(/\s+/)
    .map(formatSegment)
    .join(" ");
}

/**
 * Main parser: takes multiline OCR text and returns parsed medicine candidates (capped at 12)
 */
export function parsePrescriptionText(rawText) {
  if (!rawText || typeof rawText !== "string") return [];

  const lines = rawText.split(/\r?\n/);
  const parsedItems = [];
  let itemCounter = 0;

  for (const line of lines) {
    if (parsedItems.length >= 12) break;

    const trimmed = line.trim();
    if (!trimmed || isHallucinationLine(trimmed)) continue;

    const item = parsePrescriptionLine(trimmed, itemCounter++);
    if (item && item.medicineName && item.medicineName.trim().length > 0 && !isHallucinationLine(item.medicineName)) {
      // Avoid immediate duplicate lines
      const isDuplicate = parsedItems.some(
        (existing) => existing.medicineName.toLowerCase() === item.medicineName.toLowerCase()
      );
      if (!isDuplicate) {
        parsedItems.push(item);
      }
    }
  }

  return parsedItems.slice(0, 12);
}
