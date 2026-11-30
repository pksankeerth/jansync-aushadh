const assert = require("assert");
const {
    normalizeSaltName,
    parseStrength,
    areStrengthsEquivalent,
    normalizeStrength,
    areDosageFormsEquivalent,
    parsePackSize,
    arePackSizesComparable
} = require("../utils/normalizeMedicine");

const {
    haveSameComposition,
    classifyMatch
} = require("../utils/medicineMatchingRules");

console.log("▶ Running Hardened Medicine Matching Engine Tests...\n");

// 1. Salt name alias normalization
assert.strictEqual(normalizeSaltName("Acetaminophen"), "paracetamol");
assert.strictEqual(normalizeSaltName("Amoxycillin Trihydrate IP"), "amoxicillin");
assert.strictEqual(normalizeSaltName("Metformin Hydrochloride BP"), "metformin");
assert.strictEqual(normalizeSaltName("Potassium Clavulanate"), "clavulanic acid");
console.log("✔ Test 1: Salt name alias normalization passed");

// 2. Unit-aware strength equivalence
assert.strictEqual(areStrengthsEquivalent("500mg", "500 mg"), true);
assert.strictEqual(areStrengthsEquivalent("500mg", "0.5 g"), true);
assert.strictEqual(areStrengthsEquivalent("1000mg", "1 g"), true);
assert.strictEqual(areStrengthsEquivalent("250mcg", "0.25mg"), true);
assert.strictEqual(areStrengthsEquivalent("50 mg", "500 mg"), false);
assert.strictEqual(areStrengthsEquivalent("5mg", "50mg"), false);
assert.strictEqual(areStrengthsEquivalent("125mg/5ml", "25mg/ml"), true);
console.log("✔ Test 2: Unit-aware strength equivalence passed");

// 3. Strict dosage form validation
assert.strictEqual(areDosageFormsEquivalent("Tablet", "tab"), true);
assert.strictEqual(areDosageFormsEquivalent("Film-Coated Tablet", "Tablet"), true);
assert.strictEqual(areDosageFormsEquivalent("Capsule", "Tablet"), false);
assert.strictEqual(areDosageFormsEquivalent("Syrup", "Tablet"), false);
assert.strictEqual(areDosageFormsEquivalent("Suspension", "Syrup"), true);
assert.strictEqual(areDosageFormsEquivalent("Injection", "Tablet"), false);
console.log("✔ Test 3: Strict dosage form validation passed");

// 4. Semantic pack size normalization & comparability
assert.strictEqual(arePackSizesComparable("10 tablets", "10 Tablets"), true);
assert.strictEqual(arePackSizesComparable("10 tablets", "Strip of 10"), true);
assert.strictEqual(arePackSizesComparable("1 x 10 tablets", "10 tablets"), true);
assert.strictEqual(arePackSizesComparable("10 tablets", "15 tablets"), false);
assert.strictEqual(arePackSizesComparable("10 tablets", "30 tablets"), false);
assert.strictEqual(arePackSizesComparable("100ml bottle", "100 ml"), true);
assert.strictEqual(arePackSizesComparable("100ml", "200ml"), false);
console.log("✔ Test 4: Semantic pack size comparability passed");

// 5. Order-independent multi-salt composition matching
const compA = [
    { saltName: "Amoxicillin", strength: "500mg" },
    { saltName: "Clavulanic Acid", strength: "125mg" }
];
const compB = [
    { saltName: "Potassium Clavulanate", strength: "125 mg" },
    { saltName: "Amoxycillin", strength: "0.5 g" }
];
const compC = [
    { saltName: "Amoxicillin", strength: "250mg" },
    { saltName: "Clavulanic Acid", strength: "125mg" }
];
const compD = [
    { saltName: "Amoxicillin", strength: "500mg" }
];

assert.strictEqual(haveSameComposition(compA, compB), true);
assert.strictEqual(haveSameComposition(compA, compC), false);
assert.strictEqual(haveSameComposition(compA, compD), false);
console.log("✔ Test 5: Order-independent multi-salt composition matching passed");

// 6. Match classification test
const brandedDrug = {
    brandName: "Augmentin 625",
    composition: compA,
    dosageForm: "Tablet",
    packSize: "10 tablets"
};

const exactCandidate = {
    medicineName: "Amoxyclav 625",
    composition: compB,
    dosageForm: "Tablet",
    packSize: "Strip of 10"
};

const strengthMismatchCandidate = {
    medicineName: "Amoxyclav 375",
    composition: compC,
    dosageForm: "Tablet",
    packSize: "10 tablets"
};

const formMismatchCandidate = {
    medicineName: "Amoxyclav Syrup",
    composition: compB,
    dosageForm: "Syrup",
    packSize: "100ml"
};

const packMismatchCandidate = {
    medicineName: "Amoxyclav 625 6s",
    composition: compB,
    dosageForm: "Tablet",
    packSize: "6 tablets"
};

assert.strictEqual(classifyMatch(brandedDrug, exactCandidate), "EXACT_COMPOSITION_MATCH");
assert.strictEqual(classifyMatch(brandedDrug, strengthMismatchCandidate), "STRENGTH_MISMATCH");
assert.strictEqual(classifyMatch(brandedDrug, formMismatchCandidate), "DOSAGE_FORM_MISMATCH");
assert.strictEqual(classifyMatch(brandedDrug, packMismatchCandidate), "PACK_SIZE_NOT_COMPARABLE");
console.log("✔ Test 6: Deterministic match classification passed");

console.log("\n All Phase 2 matching engine tests PASSED successfully!");
