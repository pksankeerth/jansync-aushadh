const express = require("express");
const mongoose = require("mongoose");
const BrandedMedicine = require("../models/BrandedMedicine");
const GenericMedicine = require("../models/GenericMedicine");
const { createNormalizedKey, normalizeSaltName, SALT_ALIASES } = require("../utils/normalizeMedicine");
const { findGenericAlternatives } = require("../services/medicineMatchingService");
const authMiddleware = require("../middleware/authMiddleware");
const { requireRole } = require("../middleware/roleMiddleware");
const {
    fallbackBrandedMedicines,
    fallbackGenericMedicines
} = require("../data/fallbackMedicines");

const router = express.Router();

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

router.get("/test", (req, res) => {
    res.json({
        message: "Medicine routes are working!",
        databaseStatus: mongoose.connection.readyState === 1 ? "connected_atlas" : "resilient_fallback"
    });
});

// Protected Admin Route: Add branded medicine
router.post("/branded", authMiddleware, requireRole("ADMIN"), async (req, res) => {
    try {
        const payload = { ...req.body };
        payload.normalizedKey = createNormalizedKey(payload);
        const medicine = await BrandedMedicine.create(payload);
        return res.status(201).json({ message: "Branded medicine added successfully!", medicine });
    } catch (error) {
        return res.status(400).json({ message: "Failed to add branded medicine", error: error.message });
    }
});

// Protected Admin Route: Add generic medicine
router.post("/generic", authMiddleware, requireRole("ADMIN"), async (req, res) => {
    try {
        const payload = { ...req.body };
        payload.normalizedKey = createNormalizedKey(payload);
        const medicine = await GenericMedicine.create(payload);
        return res.status(201).json({ message: "Generic medicine added successfully!", medicine });
    } catch (error) {
        return res.status(400).json({ message: "Failed to add generic medicine", error: error.message });
    }
});

// Protected Admin Route: Delete branded medicine
router.delete("/branded/:id", authMiddleware, requireRole("ADMIN"), async (req, res) => {
    try {
        const deleted = await BrandedMedicine.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ message: "Branded medicine not found." });
        return res.status(200).json({ message: "Branded medicine deleted successfully." });
    } catch (error) {
        return res.status(500).json({ message: "Failed to delete branded medicine", error: error.message });
    }
});

// Protected Admin Route: Delete generic medicine
router.delete("/generic/:id", authMiddleware, requireRole("ADMIN"), async (req, res) => {
    try {
        const deleted = await GenericMedicine.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ message: "Generic medicine not found." });
        return res.status(200).json({ message: "Generic medicine deleted successfully." });
    } catch (error) {
        return res.status(500).json({ message: "Failed to delete generic medicine", error: error.message });
    }
});

function getRelevanceScore(name, composition, qLower) {
    const lowerName = (name || "").toLowerCase().trim();
    if (!lowerName) return 99;

    // 1. Exact name match (case-insensitive)
    if (lowerName === qLower) return 1;

    // 2. Name starts with query (^query)
    if (lowerName.startsWith(qLower)) return 2;

    // 3. Word-boundary prefix match (\bquery)
    const wordBoundaryRegex = new RegExp(`(^|[^a-z0-9])${escapeRegex(qLower)}`, "i");
    if (wordBoundaryRegex.test(lowerName)) return 3;

    // 4. Substring match in name
    if (lowerName.includes(qLower)) return 4;

    // 5. Composition / saltName match (last)
    const hasCompositionMatch = (composition || []).some((c) => {
        const sLower = (c.saltName || "").toLowerCase().trim();
        return sLower.includes(qLower);
    });
    if (hasCompositionMatch) return 5;

    return 6;
}

function sortByRelevance(list, nameField, qLower) {
    return list.slice().sort((a, b) => {
        const scoreA = getRelevanceScore(a[nameField], a.composition, qLower);
        const scoreB = getRelevanceScore(b[nameField], b.composition, qLower);
        if (scoreA !== scoreB) return scoreA - scoreB;

        // Tie-breaker: shorter name first
        const lenA = (a[nameField] || "").length;
        const lenB = (b[nameField] || "").length;
        if (lenA !== lenB) return lenA - lenB;

        return 0;
    });
}

// Public Search & Comparison Routes
router.get("/suggest", async (req, res) => {
    try {
        const rawQuery = typeof req.query.q === "string" ? req.query.q : "";
        const query = rawQuery
            .replace(/[\u2010-\u2015\u2212]/g, "-")
            .replace(/\u00A0/g, " ")
            .trim();

        if (!query || query.length < 1) {
            return res.status(200).json({
                query: "",
                suggestions: [],
                matched: false,
                hasGenericAlternative: false
            });
        }

        const qLower = query.toLowerCase();
        const safeQLower = escapeRegex(qLower);
        const prefixRegex = new RegExp(`^${safeQLower}`);

        let genericHits = [];
        let brandHits = [];

        if (mongoose.connection.readyState === 1) {
            const [generics, brands] = await Promise.all([
                GenericMedicine.find({ medicineNameLower: { $regex: prefixRegex } })
                    .select("medicineName medicineNameLower price composition dosageForm")
                    .limit(10)
                    .lean(),
                BrandedMedicine.find({ brandNameLower: { $regex: prefixRegex } })
                    .select("brandName brandNameLower mrp composition dosageForm")
                    .limit(15)
                    .lean()
            ]);
            genericHits = generics;
            brandHits = brands;
        } else {
            genericHits = fallbackGenericMedicines
                .filter((g) => (g.medicineNameLower || g.medicineName.toLowerCase()).startsWith(qLower))
                .slice(0, 10);
            brandHits = fallbackBrandedMedicines
                .filter((b) => (b.brandNameLower || b.brandName.toLowerCase()).startsWith(qLower))
                .slice(0, 15);
        }

        // Prioritize shorter/exact prefix matches
        genericHits.sort((a, b) => {
            const aLower = a.medicineNameLower || (a.medicineName || "").toLowerCase();
            const bLower = b.medicineNameLower || (b.medicineName || "").toLowerCase();
            const aExact = aLower === qLower;
            const bExact = bLower === qLower;
            if (aExact && !bExact) return -1;
            if (!aExact && bExact) return 1;
            return aLower.length - bLower.length;
        });

        brandHits.sort((a, b) => {
            const aLower = a.brandNameLower || (a.brandName || "").toLowerCase();
            const bLower = b.brandNameLower || (b.brandName || "").toLowerCase();
            const aExact = aLower === qLower;
            const bExact = bLower === qLower;
            if (aExact && !bExact) return -1;
            if (!aExact && bExact) return 1;
            return aLower.length - bLower.length;
        });

        function formatSubtext(composition, dosageForm, fallback) {
            const salts = (composition || [])
                .map((c) => {
                    const salt = c.saltName || "";
                    const str = c.strength ? ` (${c.strength})` : "";
                    return `${salt}${str}`.trim();
                })
                .filter(Boolean)
                .join(" + ");
            return [salts, dosageForm || fallback].filter(Boolean).join(" • ");
        }

        const formattedGenerics = genericHits.slice(0, 4).map((g) => ({
            label: g.medicineName,
            type: "generic",
            subtext: formatSubtext(g.composition, g.dosageForm, "Jan Aushadhi Generic"),
            price: typeof g.price === "number" ? g.price : null
        }));

        const formattedBrands = brandHits.slice(0, 6).map((b) => ({
            label: b.brandName,
            type: "brand",
            subtext: formatSubtext(b.composition, b.dosageForm, "Branded Medicine"),
            price: typeof b.mrp === "number" ? b.mrp : null
        }));

        const seenLabels = new Set();
        const suggestions = [];

        for (const item of formattedGenerics) {
            const norm = item.label.toLowerCase().trim();
            if (!seenLabels.has(norm)) {
                seenLabels.add(norm);
                suggestions.push(item);
            }
        }

        for (const item of formattedBrands) {
            const norm = item.label.toLowerCase().trim();
            if (!seenLabels.has(norm)) {
                seenLabels.add(norm);
                suggestions.push(item);
            }
            if (suggestions.length >= 10) break;
        }

        const exactBrand = brandHits.find((b) => (b.brandNameLower || b.brandName.toLowerCase()) === qLower);
        const exactGeneric = genericHits.find((g) => (g.medicineNameLower || g.medicineName.toLowerCase()) === qLower);

        return res.status(200).json({
            query,
            suggestions,
            matched: Boolean(exactBrand || exactGeneric),
            hasGenericAlternative: Boolean(exactGeneric || (exactBrand && formattedGenerics.length > 0)),
            genericAlternative: formattedGenerics[0] || null,
            matchedMedicine: exactBrand ? { type: "brand", ...exactBrand } : (exactGeneric ? { type: "generic", ...exactGeneric } : null)
        });
    } catch (error) {
        console.error("Medicine suggest error:", error.message);
        return res.status(500).json({
            query: req.query.q || "",
            suggestions: [],
            matched: false,
            error: error.message
        });
    }
});

router.get("/alternatives/:brandName", async (req, res) => {
    try {
        const result = await findGenericAlternatives(req.params.brandName);
        if (!result.brandedMedicine) return res.status(404).json(result);
        return res.status(200).json(result);
    } catch (error) {
        console.error("Medicine matching error:", error.message);
        return res.status(error.statusCode || 500).json({
            message: error.message || "Failed to find medicine alternatives."
        });
    }
});

router.get("/search", async (req, res) => {
    try {
        const rawQuery = typeof req.query.q === "string" ? req.query.q : "";
        const query = rawQuery
            .replace(/[\u2010-\u2015\u2212]/g, "-")
            .replace(/\u00A0/g, " ")
            .trim();

        if (!query || query.length < 2) {
            return res.status(200).json({
                message: "Please enter at least 2 characters to search medicines.",
                searchTerm: query || "",
                searchIntent: "brand",
                results: {
                    brandedMedicines: [],
                    genericMedicines: []
                }
            });
        }

        const safeQuery = escapeRegex(query);
        const pattern = safeQuery.replace(/[- ]+/g, "[- ]*");
        const patternPrefixRegex = new RegExp(`^${pattern}\\b`, "i");
        const patternWordRegex = new RegExp(`(^|[^a-z0-9])${pattern}([^a-z0-9]|$)`, "i");

        // 1. Build canonical salt candidates from normalized query and strength-stripped base term
        const saltCandidates = new Set();
        const normRaw = normalizeSaltName(query);
        if (normRaw) {
            saltCandidates.add(normRaw);
            if (SALT_ALIASES[normRaw]) saltCandidates.add(SALT_ALIASES[normRaw]);
        }

        const baseTerm = query
            .replace(/\b\d+(\.\d+)?\s*(mg|g|gm|mcg|µg|ug|iu|%|ml|tabs?|caps?)\b/gi, "")
            .replace(/\b\d+(\.\d+)?\b/g, "")
            .replace(/[\s\-_]+/g, " ")
            .trim();

        if (baseTerm && baseTerm.toLowerCase() !== query.toLowerCase()) {
            const normBase = normalizeSaltName(baseTerm);
            if (normBase) {
                saltCandidates.add(normBase);
                if (SALT_ALIASES[normBase]) saltCandidates.add(SALT_ALIASES[normBase]);
            }
        }

        for (const c of Array.from(saltCandidates)) {
            for (const [alias, canon] of Object.entries(SALT_ALIASES)) {
                if (canon === c) saltCandidates.add(alias);
            }
        }
        const saltCandidateList = Array.from(saltCandidates);

        let brandedMedicines = [];
        let genericMedicines = [];
        let isExactCanonicalSalt = false;

        if (mongoose.connection.readyState === 1) {
            const exactSaltConditions = saltCandidateList.map((cand) => ({
                "composition.saltName": { $regex: new RegExp(`^${escapeRegex(cand)}$`, "i") }
            }));

            const genericConditions = [
                { medicineName: { $regex: safeQuery, $options: "i" } }
            ];
            for (const cand of saltCandidateList) {
                genericConditions.push({
                    "composition.saltName": { $regex: new RegExp(`^${escapeRegex(cand)}$`, "i") }
                });
            }

            // Run exact salt check, branded search, and direct generic search in parallel
            const [saltMatch, foundBranded, foundGenerics] = await Promise.all([
                exactSaltConditions.length > 0
                    ? GenericMedicine.exists({ $or: exactSaltConditions })
                    : null,
                BrandedMedicine.find({
                    $or: [
                        { brandName: { $regex: pattern, $options: "i" } },
                        { brandName: { $regex: safeQuery, $options: "i" } },
                        { "composition.saltName": { $regex: safeQuery, $options: "i" } }
                    ]
                }).limit(40).lean(),
                GenericMedicine.find({
                    $or: genericConditions
                }).limit(40).lean()
            ]);

            isExactCanonicalSalt = Boolean(saltMatch);
            brandedMedicines = foundBranded;
            genericMedicines = foundGenerics;

            // If brand matched, supplement genericMedicines with exact brand composition salts if not already fetched
            const exactBrandMatches = brandedMedicines.filter((bm) => {
                const bName = (bm.brandName || "");
                return patternPrefixRegex.test(bName) || patternWordRegex.test(bName);
            });

            if (exactBrandMatches.length > 0 && genericMedicines.length < 10) {
                const extraSaltConditions = [];
                for (const bm of exactBrandMatches) {
                    for (const c of bm.composition || []) {
                        if (c.saltName) {
                            const norm = normalizeSaltName(c.saltName);
                            if (norm) {
                                extraSaltConditions.push({
                                    "composition.saltName": { $regex: new RegExp(`^${escapeRegex(norm)}$`, "i") }
                                });
                            }
                        }
                    }
                }
                if (extraSaltConditions.length > 0) {
                    const extraGenerics = await GenericMedicine.find({
                        $or: extraSaltConditions
                    }).limit(20).lean();
                    const existingIds = new Set(genericMedicines.map((g) => String(g._id)));
                    for (const eg of extraGenerics) {
                        if (!existingIds.has(String(eg._id))) {
                            genericMedicines.push(eg);
                            existingIds.add(String(eg._id));
                        }
                    }
                }
            }
        } else {
            // In-memory fallback
            if (saltCandidateList.length > 0) {
                isExactCanonicalSalt = fallbackGenericMedicines.some((gm) =>
                    (gm.composition || []).some((c) =>
                        saltCandidateList.some((cand) => (c.saltName || "").toLowerCase() === cand.toLowerCase())
                    )
                );
            }

            const regex = new RegExp(pattern, "i");
            brandedMedicines = fallbackBrandedMedicines.filter((m) =>
                regex.test(m.brandName) ||
                (m.composition && m.composition.some((c) => regex.test(c.saltName)))
            );

            genericMedicines = fallbackGenericMedicines.filter((m) => {
                if (regex.test(m.medicineName)) return true;
                return (m.composition || []).some((c) =>
                    saltCandidateList.some((cand) => (c.saltName || "").toLowerCase() === cand.toLowerCase()) || regex.test(c.saltName)
                );
            });
        }

        // Rank matched medicines by relevance before slicing top 20
        const qLower = query.toLowerCase();
        const rankedBranded = sortByRelevance(brandedMedicines, "brandName", qLower).slice(0, 20);
        const rankedGenerics = sortByRelevance(genericMedicines, "medicineName", qLower).slice(0, 20);

        // Determine searchIntent dynamically
        let searchIntent = "brand";
        if (isExactCanonicalSalt) {
            searchIntent = "generic";
        } else if (rankedBranded.length === 0 && rankedGenerics.length > 0) {
            searchIntent = "generic";
        } else {
            searchIntent = "brand";
        }

        // Batched Generic Match Telemetry for Branded Medicines
        const distinctNormalizedKeys = Array.from(
            new Set(rankedBranded.map((bm) => bm.normalizedKey).filter(Boolean))
        );

        let matchingGenerics = [];
        if (distinctNormalizedKeys.length > 0) {
            if (mongoose.connection.readyState === 1) {
                matchingGenerics = await GenericMedicine.find({
                    normalizedKey: { $in: distinctNormalizedKeys }
                }).select("medicineName price pmBjpCode pmbjpCode normalizedKey").lean();
            } else {
                matchingGenerics = fallbackGenericMedicines.filter((gm) =>
                    distinctNormalizedKeys.includes(gm.normalizedKey)
                );
            }
        }

        const genericsByKey = new Map();
        for (const gm of matchingGenerics) {
            if (!genericsByKey.has(gm.normalizedKey)) {
                genericsByKey.set(gm.normalizedKey, []);
            }
            genericsByKey.get(gm.normalizedKey).push(gm);
        }

        const enhancedBrandedMedicines = rankedBranded.map((bm) => {
            const matches = (bm.normalizedKey && genericsByKey.get(bm.normalizedKey)) || [];
            const exactGenericMatchCount = matches.length;

            let bestGenericPreview = null;
            if (matches.length > 0) {
                let lowestMatch = matches[0];
                for (let i = 1; i < matches.length; i++) {
                    if (matches[i].price < lowestMatch.price) {
                        lowestMatch = matches[i];
                    }
                }

                const price = typeof lowestMatch.price === "number" ? lowestMatch.price : 0;
                const mrp = typeof bm.mrp === "number" ? bm.mrp : 0;
                const savingsAmount = mrp > price ? Number((mrp - price).toFixed(2)) : 0;
                const savingsPercent = mrp > 0 ? Math.max(0, Math.round((savingsAmount / mrp) * 100)) : 0;

                bestGenericPreview = {
                    pmBjpCode: lowestMatch.pmBjpCode || lowestMatch.pmbjpCode || "",
                    medicineName: lowestMatch.medicineName,
                    price,
                    savingsAmount,
                    savingsPercent
                };
            }

            return {
                ...bm,
                exactGenericMatchCount,
                bestGenericPreview
            };
        });

        return res.status(200).json({
            message: "Medicine search completed successfully",
            searchTerm: query,
            searchIntent,
            results: {
                brandedMedicines: enhancedBrandedMedicines,
                genericMedicines: rankedGenerics
            }
        });
    } catch (error) {
        console.error("Medicine search error:", error.message);
        return res.status(500).json({ message: "Failed to search medicines" });
    }
});

module.exports = router;
