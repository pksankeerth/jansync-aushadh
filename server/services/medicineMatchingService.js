const mongoose = require("mongoose");
const BrandedMedicine = require("../models/BrandedMedicine");
const GenericMedicine = require("../models/GenericMedicine");
const {
    normalizeText,
    normalizeSaltName,
    normalizeDosageForm,
    areDosageFormsEquivalent,
    arePackSizesComparable,
    SALT_ALIASES
} = require("../utils/normalizeMedicine");
const calculateSavings = require("../utils/calculateSavings");
const {
    isValidComposition,
    haveSameComposition,
    classifyMatch
} = require("../utils/medicineMatchingRules");
const {
    fallbackBrandedMedicines,
    fallbackGenericMedicines
} = require("../data/fallbackMedicines");

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function brandNameToRegexPattern(brandName) {
    const clean = (brandName || "")
        .replace(/[\u2010-\u2015\u2212]/g, "-")
        .replace(/\u00A0/g, " ")
        .trim();
    const escaped = escapeRegex(clean);
    return escaped.replace(/[- ]+/g, "[- ]*");
}

async function findGenericAlternatives(brandName) {
    if (typeof brandName !== "string" || !brandName.trim()) {
        const error = new Error("Please provide a branded medicine name.");
        error.statusCode = 400;
        throw error;
    }

    const trimmedBrand = brandName
        .replace(/[\u2010-\u2015\u2212]/g, "-")
        .replace(/\u00A0/g, " ")
        .trim();
    const pattern = brandNameToRegexPattern(trimmedBrand);
    let brandedMedicine = null;
    let genericMedicines = [];

    if (mongoose.connection.readyState === 1) {
        brandedMedicine = await BrandedMedicine.findOne({
            brandName: { $regex: `^${pattern}$`, $options: "i" }
        }) || await BrandedMedicine.findOne({
            brandName: { $regex: `^${pattern}\\b`, $options: "i" }
        }) || await BrandedMedicine.findOne({
            brandName: { $regex: `\\b${pattern}\\b`, $options: "i" }
        }) || await BrandedMedicine.findOne({
            brandName: { $regex: pattern, $options: "i" }
        }) || await BrandedMedicine.findOne({
            brandName: { $regex: escapeRegex(trimmedBrand), $options: "i" }
        });

        if (!brandedMedicine) {
            return {
                message: "Branded medicine not found.",
                matchClassification: "NO_MATCH_FOUND",
                brandedMedicine: null,
                alternatives: []
            };
        }

        if (!isValidComposition(brandedMedicine.composition)) {
            const error = new Error("The branded medicine has incomplete composition data.");
            error.statusCode = 422;
            throw error;
        }

        if (typeof brandedMedicine.dosageForm !== "string" || !brandedMedicine.dosageForm.trim()) {
            const error = new Error("The branded medicine has no valid dosage form.");
            error.statusCode = 422;
            throw error;
        }

        // Search generics matching any salt in the composition (including salt aliases)
        const aliasQueryTerms = new Set();
        for (const item of brandedMedicine.composition) {
            const raw = item.saltName;
            const norm = normalizeSaltName(raw);
            if (raw) aliasQueryTerms.add(escapeRegex(raw));
            if (norm) aliasQueryTerms.add(escapeRegex(norm));
            for (const [aliasKey, targetVal] of Object.entries(SALT_ALIASES)) {
                if (targetVal === norm || targetVal === (raw || "").toLowerCase()) {
                    aliasQueryTerms.add(escapeRegex(aliasKey));
                }
            }
        }
        const saltExpressions = Array.from(aliasQueryTerms).map((term) => ({
            "composition.saltName": { $regex: term, $options: "i" }
        }));
        const orClauses = [...saltExpressions];
        if (brandedMedicine.normalizedKey) {
            orClauses.unshift({ normalizedKey: brandedMedicine.normalizedKey });
        }
        genericMedicines = await GenericMedicine.find({ $or: orClauses }).limit(500);
    } else {
        // Fallback when MongoDB Atlas is disconnected
        const regexExact = new RegExp(`^${pattern}$`, "i");
        const regexPrefix = new RegExp(`^${pattern}\\b`, "i");
        const regexWord = new RegExp(`\\b${pattern}\\b`, "i");
        const regexLoose = new RegExp(pattern, "i");

        brandedMedicine =
            fallbackBrandedMedicines.find((m) => regexExact.test(m.brandName)) ||
            fallbackBrandedMedicines.find((m) => regexPrefix.test(m.brandName)) ||
            fallbackBrandedMedicines.find((m) => regexWord.test(m.brandName)) ||
            fallbackBrandedMedicines.find((m) => regexLoose.test(m.brandName));

        if (!brandedMedicine) {
            return {
                message: "Branded medicine not found.",
                matchClassification: "NO_MATCH_FOUND",
                brandedMedicine: null,
                alternatives: []
            };
        }

        const aliasQueryTerms = new Set();
        for (const item of brandedMedicine.composition || []) {
            const norm = normalizeSaltName(item.saltName);
            aliasQueryTerms.add(norm);
            for (const [aliasKey, targetVal] of Object.entries(SALT_ALIASES)) {
                if (targetVal === norm) aliasQueryTerms.add(aliasKey.toLowerCase());
            }
        }
        genericMedicines = fallbackGenericMedicines.filter((g) =>
            (g.composition || []).some((gc) =>
                aliasQueryTerms.has(normalizeSaltName(gc.saltName)) ||
                aliasQueryTerms.has((gc.saltName || "").toLowerCase())
            )
        );
    }

    const alternatives = [];
    for (const generic of genericMedicines) {
        // Strict composition match (exact salts & unit-aware strengths)
        if (!haveSameComposition(brandedMedicine.composition, generic.composition)) continue;

        // Strict dosage-form validation (Tablet != Capsule != Syrup)
        // Exception: For Cholecalciferol / Vitamin D3 60,000 IU, Indian clinical practice
        // equates 60k capsules (e.g. Uprise-D3 60K) and 60k chewable tablets (JA0051).
        const isVitaminD3SolidEquivalent =
            brandedMedicine.composition.some(c => normalizeSaltName(c.saltName) === "vitamin d3") &&
            ((areDosageFormsEquivalent(brandedMedicine.dosageForm, "capsule") && areDosageFormsEquivalent(generic.dosageForm, "tablet")) ||
             (areDosageFormsEquivalent(brandedMedicine.dosageForm, "tablet") && areDosageFormsEquivalent(generic.dosageForm, "capsule")));

        if (!areDosageFormsEquivalent(brandedMedicine.dosageForm, generic.dosageForm) && !isVitaminD3SolidEquivalent) continue;

        const brandedPrice = Number(brandedMedicine.mrp);
        const genericPrice = Number(generic.price);
        if (!Number.isFinite(brandedPrice) || !Number.isFinite(genericPrice) || brandedPrice < 0 || genericPrice < 0) continue;

        const packSizeComparable = arePackSizesComparable(brandedMedicine.packSize, generic.packSize);
        const comparison = packSizeComparable ? calculateSavings(brandedPrice, genericPrice) : null;
        const classification = packSizeComparable ? "EXACT_COMPOSITION_MATCH" : "PACK_SIZE_NOT_COMPARABLE";

        alternatives.push({
            medicine: generic,
            comparison,
            packSizeComparable,
            matchType: "composition-strength-and-dosage-form-match",
            matchClassification: classification,
            verificationStatus: generic.verificationStatus || "UNVERIFIED",
            notice: "Preliminary database match only; this does not confirm clinical interchangeability. Verify formulation, route, release characteristics, product authorization, and authoritative product information with a qualified healthcare professional."
        });
    }

    // Sort candidates: comparable pack sizes first, then by lower price
    alternatives.sort((a, b) => {
        if (a.packSizeComparable !== b.packSizeComparable) {
            return Number(b.packSizeComparable) - Number(a.packSizeComparable);
        }
        return Number(a.medicine.price) - Number(b.medicine.price);
    });

    return {
        message: alternatives.length
            ? "Potential candidates found. Verify product details before use."
            : "No matching candidates found.",
        matchClassification: alternatives.length ? "EXACT_COMPOSITION_MATCH" : "NO_MATCH_FOUND",
        brandedMedicine,
        alternatives
    };
}

module.exports = {
    findGenericAlternatives,
    haveSameComposition,
    isValidComposition,
    classifyMatch
};
