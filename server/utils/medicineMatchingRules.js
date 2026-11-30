const {
    normalizeText,
    normalizeSaltName,
    normalizeStrength,
    areStrengthsEquivalent,
    areDosageFormsEquivalent,
    arePackSizesComparable,
    splitCombinedSalts
} = require("./normalizeMedicine");

function isValidComposition(composition) {
    return (
        Array.isArray(composition) &&
        composition.length > 0 &&
        composition.every(
            (item) =>
                item &&
                typeof item.saltName === "string" &&
                item.saltName.trim() &&
                typeof item.strength === "string" &&
                item.strength.trim()
        )
    );
}

function normalizedItems(composition) {
    const split = splitCombinedSalts(composition);
    return split
        .map((item) => ({
            saltName: normalizeSaltName(item.saltName),
            strength: item.strength,
            canonicalStrength: normalizeStrength(item.strength)
        }))
        .sort((a, b) => a.saltName.localeCompare(b.saltName) || a.canonicalStrength.localeCompare(b.canonicalStrength));
}

/**
 * Order-independent multi-salt comparison with unit-aware strength equivalence.
 */
function haveSameComposition(firstComposition, secondComposition) {
    if (!isValidComposition(firstComposition) || !isValidComposition(secondComposition)) {
        return false;
    }
    if (firstComposition.length !== secondComposition.length) {
        return false;
    }

    const first = normalizedItems(firstComposition);
    const second = normalizedItems(secondComposition);

    return first.every((item, index) => {
        const partner = second[index];
        return (
            item.saltName === partner.saltName &&
            areStrengthsEquivalent(item.strength, partner.strength)
        );
    });
}

/**
 * Deterministic match classification:
 * - EXACT_COMPOSITION_MATCH
 * - STRENGTH_MISMATCH
 * - DOSAGE_FORM_MISMATCH
 * - INGREDIENT_MISMATCH
 * - PACK_SIZE_NOT_COMPARABLE
 */
function classifyMatch(branded, candidate) {
    if (!branded || !candidate) return "NO_MATCH_FOUND";

    if (!isValidComposition(branded.composition) || !isValidComposition(candidate.composition)) {
        return "INGREDIENT_MISMATCH";
    }

    const bItems = normalizedItems(branded.composition);
    const cItems = normalizedItems(candidate.composition);

    if (bItems.length !== cItems.length) {
        return "INGREDIENT_MISMATCH";
    }

    // Check if salt names match in order
    const saltNamesMatch = bItems.every((item, i) => item.saltName === cItems[i].saltName);
    if (!saltNamesMatch) {
        return "INGREDIENT_MISMATCH";
    }

    // Check if strengths match
    const strengthsMatch = bItems.every((item, i) =>
        areStrengthsEquivalent(item.strength, cItems[i].strength)
    );
    if (!strengthsMatch) {
        return "STRENGTH_MISMATCH";
    }

    // Check dosage form
    if (!areDosageFormsEquivalent(branded.dosageForm, candidate.dosageForm)) {
        return "DOSAGE_FORM_MISMATCH";
    }

    // Check pack size comparability
    if (!arePackSizesComparable(branded.packSize, candidate.packSize)) {
        return "PACK_SIZE_NOT_COMPARABLE";
    }

    return "EXACT_COMPOSITION_MATCH";
}

module.exports = {
    isValidComposition,
    normalizedItems,
    haveSameComposition,
    classifyMatch
};
