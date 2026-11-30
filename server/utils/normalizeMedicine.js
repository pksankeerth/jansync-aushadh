/**
 * Hardened medicine normalization engine for JanSyncRx.
 * Provides deterministic salt name, unit-aware strength, dosage form,
 * and semantic pack-size normalization without loose fuzzy false positives.
 */

const SALT_ALIASES = {
    "acetaminophen": "paracetamol",
    "amoxycillin": "amoxicillin",
    "amoxycillin trihydrate": "amoxicillin",
    "amoxicillin trihydrate": "amoxicillin",
    "clavulanate potassium": "clavulanic acid",
    "clavulanate": "clavulanic acid",
    "potassium clavulanate": "clavulanic acid",
    "metformin hydrochloride": "metformin",
    "metformin hcl": "metformin",
    "atorvastatin calcium": "atorvastatin",
    "atorvastatin trihydrate": "atorvastatin",
    "ciprofloxacin hydrochloride": "ciprofloxacin",
    "ciprofloxacin hcl": "ciprofloxacin",
    "pantoprazole sodium": "pantoprazole",
    "pantoprazole sodium sesquihydrate": "pantoprazole",
    "omeprazole magnesium": "omeprazole",
    "azithromycin dihydrate": "azithromycin",
    "cetirizine hydrochloride": "cetirizine",
    "cetirizine dihydrochloride": "cetirizine",
    "levocetirizine hydrochloride": "levocetirizine",
    "levocetirizine dihydrochloride": "levocetirizine",
    "losartan potassium": "losartan",
    "telmisartan": "telmisartan",
    "amlodipine besylate": "amlodipine",
    "amlodipine camsylate": "amlodipine",
    "ibuprofen": "ibuprofen",
    "diclofenac sodium": "diclofenac",
    "diclofenac potassium": "diclofenac",
    "diclofenac diethylamine": "diclofenac",
    "cefuroxime axetil": "cefuroxime",
    "cholecalciferol": "vitamin d3",
    "levothyroxine": "thyroxine",
    "levothyroxine sodium": "thyroxine",
    "thyroxine sodium": "thyroxine",
    "ascorbic acid": "vitamin c",
    "calcium carbonate": "calcium",
    "calcium aspartate": "calcium",
    "calcium orotate": "calcium",
    "calcium citrate": "calcium",
    "tocopheryl acetate": "vitamin e",
    "folate": "folic acid",
    "tazobactum": "tazobactam"
};

const DOSAGE_FORM_FAMILIES = {
    tablet: [
        "tablet",
        "tab",
        "tabs",
        "tablets",
        "film coated tablet",
        "film-coated tablet",
        "chewable tablet",
        "dispersible tablet",
        "enteric coated tablet",
        "extended release tablet",
        "sustained release tablet",
        "er tablet",
        "sr tablet",
        "dt"
    ],
    capsule: [
        "capsule",
        "cap",
        "caps",
        "capsules",
        "soft gelatin capsule",
        "hard gelatin capsule",
        "softgel"
    ],
    syrup: [
        "syrup",
        "syr",
        "suspension",
        "susp",
        "oral liquid",
        "oral suspension",
        "oral solution",
        "elixir",
        "solution",
        "liquid"
    ],
    injection: [
        "injection",
        "inj",
        "vial",
        "ampoule",
        "iv infusion",
        "infusion"
    ],
    drops: [
        "eye drops",
        "ear drops",
        "nasal drops",
        "drops",
        "ophthalmic solution",
        "ophthalmic"
    ],
    topical: [
        "ointment",
        "cream",
        "gel",
        "lotion",
        "topical gel",
        "emulgel",
        "paint",
        "soap",
        "wash"
    ],
    inhaler: [
        "inhaler",
        "rotacap",
        "respules",
        "respule",
        "inhalation",
        "mdi",
        "nebuliser",
        "aerosol"
    ],
    powder: [
        "powder",
        "sachet",
        "granules"
    ]
};

// Formulation keywords to strip from salt names
const FORMULATION_SUFFIXES_REGEX = /\b(gastro[\s-]?resistant|prolonged[\s-]?release|sustained[\s-]?release|extended[\s-]?release|modified[\s-]?release|delayed[\s-]?release|controlled[\s-]?release|timed[\s-]?release|enteric[\s-]?coated|film[\s-]?coated|dispersible|chewable|mouth[\s-]?dissolving|effervescent|sublingual|buccal|orally[\s-]?disintegrating|fast[\s-]?dissolving|paediatric|pediatric|pure|dry|sugar[\s-]?free|pr|sr|er|cr|xr|mr|dr|tr|ir|dt|md|od|fc|ec)\b/gi;

// Dosage form words mistakenly attached to salt strings
const DOSAGE_FORM_WORDS_REGEX = /\b(tablets?|capsules?|injections?|syrups?|suspensions?|solutions?|drops?|ointments?|creams?|gels?|emulgels?|lotions?|inhalers?|respules?|rotacaps?|powders?|sachets?|granules?|liquids?|elixirs?|liniments?|vial|ampoule|infusion|spray|paint|mouthwash|gargle|soap|shampoo|lotion|wash)\b/gi;

// Pharmacopoeia standards
const PHARMACOPOEIA_REGEX = /\b(ip|bp|usp|i\.p\.|b\.p\.|u\.s\.p\.)\b/gi;

// Trailing / leading salt ester & radical variations to strip when building normalizedKey
const SALT_RADICALS_REGEX = /\b(hydrochloride|dihydrochloride|chlorhydrate|hcl|sodium|potassium|calcium|magnesium|dihydrate|trihydrate|monohydrate|sesquihydrate|mesylate|besylate|camsylate|maleate|tartrate|succinate|fumarate|phosphate|sulphate|sulfate|nitrate|acetate|gluconate|citrate|valerate|propionate|dipropionate|butyrate|benzoate|axetil)\b/gi;

function normalizeText(value) {
    if (value === null || value === undefined) return "";
    return String(value).toLowerCase().replace(/\s+/g, " ").trim();
}

function normalizeSaltName(value) {
    if (!value) return "";
    let cleaned = normalizeText(value)
        .replace(/[._-]+/g, " ")
        .replace(PHARMACOPOEIA_REGEX, " ")
        .replace(FORMULATION_SUFFIXES_REGEX, " ")
        .replace(DOSAGE_FORM_WORDS_REGEX, " ")
        .replace(/\s+/g, " ")
        .trim();

    // Check direct alias first (e.g. "potassium clavulanate", "amoxycillin", "acetaminophen")
    if (SALT_ALIASES[cleaned]) {
        return SALT_ALIASES[cleaned];
    }

    // Strip salt esters and radicals
    let stripped = cleaned
        .replace(SALT_RADICALS_REGEX, " ")
        .replace(/\s+/g, " ")
        .trim();

    // Check alias again after stripping radicals
    if (SALT_ALIASES[stripped]) {
        return SALT_ALIASES[stripped];
    }

    // Spelling normalization
    if (stripped.startsWith("amoxycillin")) stripped = stripped.replace(/^amoxycillin/, "amoxicillin");
    if (stripped === "clavulanate" || stripped === "clavulanic") stripped = "clavulanic acid";

    return stripped || cleaned;
}

function parseStrength(strengthStr) {
    if (!strengthStr) return null;
    const clean = normalizeText(strengthStr).replace(/,/g, "");

    // Combination / ratio e.g. 125mg/5ml, 25mg/ml, 10g/15ml
    const ratioMatch = clean.match(/^(\d+(?:\.\d+)?)\s*(mg|g|gm|mcg|µg|ug)\s*\/\s*(?:(\d+(?:\.\d+)?)\s*)?(ml|l)$/);
    if (ratioMatch) {
        let numMg = parseFloat(ratioMatch[1]);
        const numUnit = ratioMatch[2];
        let denomMl = ratioMatch[3] ? parseFloat(ratioMatch[3]) : 1;
        const denomUnit = ratioMatch[4];

        if (numUnit === "g" || numUnit === "gm") numMg *= 1000;
        if (numUnit === "mcg" || numUnit === "µg" || numUnit === "ug") numMg /= 1000;
        if (denomUnit === "l") denomMl *= 1000;

        const mgPerMl = denomMl > 0 ? numMg / denomMl : numMg;
        return {
            type: "ratio",
            mgPerMl: Number(mgPerMl.toFixed(4)),
            canonical: `${Number(mgPerMl.toFixed(4))}mg/ml`
        };
    }

    // Percentage e.g. 2% or 2% w/v or 1.16% w/w
    const pctMatch = clean.match(/^(\d+(?:\.\d+)?)\s*%/);
    if (pctMatch) {
        const val = parseFloat(pctMatch[1]);
        return {
            type: "percentage",
            value: val,
            canonical: `${val}%`
        };
    }

    // Mass / unit e.g. 500mg, 0.5g, 250mcg, 60,000 IU, 100000 AU
    const massMatch = clean.match(/^(\d+(?:\.\d+)?)\s*(mg|g|gm|mcg|µg|ug|iu|au|units?)\b/);
    if (massMatch) {
        const val = parseFloat(massMatch[1]);
        const unit = massMatch[2];

        if (unit === "g" || unit === "gm") {
            const mg = val * 1000;
            return { type: "mass", mg: Number(mg.toFixed(4)), canonical: `${Number(mg.toFixed(4))}mg` };
        }
        if (unit === "mcg" || unit === "µg" || unit === "ug") {
            const mg = val / 1000;
            return { type: "mass", mg: Number(mg.toFixed(4)), canonical: `${Number(mg.toFixed(4))}mg` };
        }
        if (unit === "mg") {
            return { type: "mass", mg: Number(val.toFixed(4)), canonical: `${Number(val.toFixed(4))}mg` };
        }
        if (unit === "iu" || unit === "unit" || unit === "units") {
            return { type: "iu", value: val, canonical: `${val}iu` };
        }
        if (unit === "au") {
            return { type: "au", value: val, canonical: `${val}au` };
        }
    }

    return {
        type: "raw",
        canonical: clean.replace(/\s+/g, "")
    };
}

function areStrengthsEquivalent(strA, strB) {
    if (!strA || !strB) return false;
    const parsedA = parseStrength(strA);
    const parsedB = parseStrength(strB);
    if (!parsedA || !parsedB) return false;
    if (parsedA.type !== parsedB.type) return false;

    if (parsedA.type === "mass") {
        return Math.abs(parsedA.mg - parsedB.mg) < 0.0001;
    }
    if (parsedA.type === "ratio") {
        return Math.abs(parsedA.mgPerMl - parsedB.mgPerMl) < 0.0001;
    }
    if (parsedA.type === "percentage") {
        return Math.abs(parsedA.value - parsedB.value) < 0.0001;
    }
    if (parsedA.type === "iu" || parsedA.type === "au") {
        return Math.abs(parsedA.value - parsedB.value) < 0.0001;
    }
    return parsedA.canonical === parsedB.canonical;
}

function normalizeStrength(value) {
    const parsed = parseStrength(value);
    return parsed ? parsed.canonical : normalizeText(value).replace(/\s+/g, "");
}

function getDosageFormFamily(form) {
    if (!form) return "";
    const clean = normalizeText(form).replace(/[._-]+/g, " ").replace(/\s+/g, " ");
    for (const [family, aliases] of Object.entries(DOSAGE_FORM_FAMILIES)) {
        if (family === clean || aliases.includes(clean)) return family;
    }
    return clean;
}

function normalizeDosageForm(value) {
    return getDosageFormFamily(value);
}

function areDosageFormsEquivalent(formA, formB) {
    if (!formA || !formB) return false;
    const famA = getDosageFormFamily(formA);
    const famB = getDosageFormFamily(formB);
    return Boolean(famA && famB && famA === famB);
}

function splitCombinedSalts(composition) {
    if (!Array.isArray(composition)) return [];
    const result = [];
    for (const item of composition) {
        if (!item) continue;
        const name = String(item.saltName || "").trim();
        if (/^trypsin\s*(?:\+|\band\b|\s|-)\s*chymotrypsin$/i.test(name) || /trypsin\s+chymotrypsin/i.test(name)) {
            const str = item.strength || "standard";
            result.push({ saltName: "Trypsin", strength: str });
            result.push({ saltName: "Chymotrypsin", strength: str });
        } else {
            result.push(item);
        }
    }
    return result;
}

function normalizeComposition(composition = []) {
    if (!Array.isArray(composition)) return [];
    const split = splitCombinedSalts(composition);
    return split
        .map((item) => ({
            saltName: normalizeSaltName(item && item.saltName),
            strength: normalizeStrength(item && item.strength)
        }))
        .filter(item => Boolean(item.saltName))
        .sort((a, b) => a.saltName.localeCompare(b.saltName) || a.strength.localeCompare(b.strength));
}

function createNormalizedKey(medicine) {
    const composition = normalizeComposition(medicine && medicine.composition);
    const dosageForm = normalizeDosageForm(medicine && medicine.dosageForm);
    return JSON.stringify({ composition, dosageForm });
}

function parsePackSize(packStr) {
    if (!packStr) return null;
    const clean = normalizeText(packStr);

    const multiMatch = clean.match(/(\d+)\s*x\s*(\d+)/i);
    if (multiMatch) {
        return {
            quantity: parseInt(multiMatch[1], 10) * parseInt(multiMatch[2], 10),
            isCount: true
        };
    }

    const countMatch = clean.match(/\b(\d+)\s*(tablets?|tabs?|capsules?|caps?|units?|pills?|pcs|pieces?|s|'s)?\b/i);
    if (countMatch && !clean.includes("ml") && !clean.includes("gm") && !clean.includes("g")) {
        return {
            quantity: parseInt(countMatch[1], 10),
            isCount: true
        };
    }

    const mlMatch = clean.match(/(\d+(?:\.\d+)?)\s*ml\b/i);
    if (mlMatch) {
        return {
            quantity: parseFloat(mlMatch[1]),
            unit: "ml",
            isVolume: true
        };
    }

    return { raw: clean };
}

function arePackSizesComparable(first, second) {
    if (!first || !second) return false;
    const p1 = parsePackSize(first);
    const p2 = parsePackSize(second);
    if (!p1 || !p2) return false;

    if (p1.isCount && p2.isCount) {
        return p1.quantity === p2.quantity;
    }
    if (p1.isVolume && p2.isVolume) {
        return p1.unit === p2.unit && Math.abs(p1.quantity - p2.quantity) < 0.01;
    }

    return normalizeText(first) === normalizeText(second);
}

function normalizePackSize(value) {
    const parsed = parsePackSize(value);
    if (parsed && parsed.isCount) return `${parsed.quantity} units`;
    if (parsed && parsed.isVolume) return `${parsed.quantity} ${parsed.unit}`;
    return normalizeText(value);
}

/**
 * Extract standardized dosage form from arbitrary text (generic name, pack label, etc.)
 */
function extractDosageFormFromText(...texts) {
    const combined = texts.filter(Boolean).join(" ").toLowerCase();
    if (/\b(capsule|capsules|cap|caps|softgel|soft gelatin)\b/i.test(combined)) return "Capsule";
    if (/\b(tablet|tablets|tab|tabs|dt|chewable|dispersible|gastro-resistant)\b/i.test(combined)) return "Tablet";
    if (/\b(syrup|suspension|oral suspension|oral solution|solution|liquid|emulsion|elixir|expectorant)\b/i.test(combined)) return "Syrup";
    if (/\b(inhaler|mdi|respules?|rotacap|nebuliser|inhalation|aerosol)\b/i.test(combined)) return "Inhaler";
    if (/\b(injection|inj|vial|ampoule|infusion|cartridge)\b/i.test(combined)) return "Injection";
    if (/\b(eye drops|ear drops|nasal drops|drops|ophthalmic)\b/i.test(combined)) return "Drops";
    if (/\b(cream|gel|ointment|lotion|emulgel|soap|topical)\b/i.test(combined)) return "Topical";
    if (/\b(powder|sachet|jar|granules)\b/i.test(combined)) return "Powder";
    return "Tablet";
}

/**
 * Robust PMBI generic name parser that extracts clean { composition, dosageForm }
 */
function parsePmbiGenericName(genericName, unitSize = "") {
    const dosageForm = extractDosageFormFromText(genericName, unitSize);

    // Normalize spacing and commas in numbers (e.g. 60,000 IU)
    let cleanName = (genericName || "").replace(/(\d+),(\d{3})/g, "$1$2").trim();

    // Remove standalone formulation brackets like (Enteric Coated), (Sustained Release), (Sugar Free), etc.
    cleanName = cleanName.replace(/\((?:Enteric Coated|Sustained Release|Prolonged Release|Dispersible|Film Coated|Gastro-resistant|Sugar Free|Mouth Dissolving)\)/gi, "");

    // Split multi-salts on '+', ',', and ' and '
    const rawParts = cleanName
        .split(/(?:\s*\+\s*|\s*,\s*|\s+and\s+)/i)
        .map(s => s.trim())
        .filter(Boolean);

    const composition = [];

    // Check if trailing combination strength like "40mg/5mg" or "100mg/325mg"
    const trailingComboMatch = cleanName.match(/\b(\d+(?:\.\d+)?\s*(?:mg|g|mcg|iu|au|%)\s*\/\s*\d+(?:\.\d+)?\s*(?:mg|g|mcg|iu|au|%))\b/i);

    for (let idx = 0; idx < rawParts.length; idx++) {
        let part = rawParts[idx];

        // Match strength inside parentheses: e.g. "Faropenem (200mg)"
        const parenMatch = part.match(/\((.*?)\)/);
        let strength = "";
        let saltName = "";

        if (parenMatch && /\b(?:\d+(?:\.\d+)?\s*(?:mg|g|gm|mcg|µg|ug|iu|au|%|units?))\b/i.test(parenMatch[1])) {
            strength = parenMatch[1].replace(/\s+/g, "").trim();
            saltName = part.replace(parenMatch[0], "").trim();
        } else {
            // Match strength patterns: e.g. "500mg", "100 mg", "1.16%w/w", "25mg per ml", "125 mg per 5 ml", "60000 IU"
            const strMatch = part.match(/\b(\d+(?:\.\d+)?\s*(?:mg|g|gm|mcg|µg|ug|iu|au|%|units?)(?:\s*(?:\/|\bw\/v|\bw\/w|\/puff|\/dose|\/ml|\/5ml|per\s*(?:5\s*)?ml))?)\b/i);
            if (strMatch) {
                strength = strMatch[1].replace(/per\s*ml/i, "/ml").replace(/per\s*5\s*ml/i, "/5ml").replace(/\s+/g, "").trim();
                saltName = (part.substring(0, strMatch.index) + " " + part.substring(strMatch.index + strMatch[0].length)).trim();
            } else if (trailingComboMatch && rawParts.length === 2) {
                const comboParts = trailingComboMatch[1].split("/");
                strength = comboParts[idx].replace(/\s+/g, "").trim();
                saltName = part;
            } else {
                // Check if overall generic name has strength e.g. "Aceclofenac Tablets IP 100 mg"
                const overallStrMatch = cleanName.match(/\b(\d+(?:\.\d+)?\s*(?:mg|g|gm|mcg|µg|ug|iu|au|%|units?)(?:\s*(?:\/|\bw\/v|\bw\/w|\/puff|\/dose|\/ml|\/5ml|per\s*(?:5\s*)?ml))?)\b/i);
                if (overallStrMatch) {
                    strength = overallStrMatch[1].replace(/per\s*ml/i, "/ml").replace(/per\s*5\s*ml/i, "/5ml").replace(/\s+/g, "").trim();
                } else {
                    strength = "standard";
                }
                saltName = part;
            }
        }

        // Clean saltName
        saltName = saltName
            .replace(FORMULATION_SUFFIXES_REGEX, " ")
            .replace(DOSAGE_FORM_WORDS_REGEX, " ")
            .replace(PHARMACOPOEIA_REGEX, " ")
            .replace(/[()]/g, " ")
            .replace(/\s+/g, " ")
            .trim();

        if (!saltName && part) {
            saltName = part.replace(/[()]/g, " ").replace(PHARMACOPOEIA_REGEX, " ").trim();
        }

        if (saltName) {
            const formattedSalt = saltName.charAt(0).toUpperCase() + saltName.slice(1);
            composition.push({
                saltName: formattedSalt,
                strength: strength || "standard"
            });
        }
    }

    return {
        composition: splitCombinedSalts(composition),
        dosageForm
    };
}

module.exports = {
    SALT_ALIASES,
    normalizeText,
    normalizeSaltName,
    parseStrength,
    areStrengthsEquivalent,
    normalizeStrength,
    getDosageFormFamily,
    normalizeDosageForm,
    areDosageFormsEquivalent,
    splitCombinedSalts,
    normalizeComposition,
    createNormalizedKey,
    parsePackSize,
    normalizePackSize,
    arePackSizesComparable,
    extractDosageFormFromText,
    parsePmbiGenericName
};
