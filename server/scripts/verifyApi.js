const http = require("http");
const mongoose = require("mongoose");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.join(__dirname, "../.env") });

const app = require("../index");
const { findGenericAlternatives } = require("../services/medicineMatchingService");

const testQueries = [
    "Zerodol SP",
    "Shelcal 500",
    "Chymoral Forte",
    "Uprise D3 60K",
    "Pan-D"
];

async function runVerification() {
    console.log("================================================================================");
    console.log(" JanSync Live API Verification: 5 Key Query Resolution & Search Tightening");
    console.log("================================================================================\n");

    // Start server on an ephemeral port
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;
    console.log(`Ephemeral test server running at ${baseUrl}`);

    // Wait for MongoDB Atlas connection
    if (mongoose.connection.readyState !== 1) {
        console.log("Waiting for MongoDB connection...");
        await new Promise((resolve) => {
            mongoose.connection.once("connected", resolve);
        });
    }
    console.log(`MongoDB state: ${mongoose.connection.readyState === 1 ? "CONNECTED (Atlas)" : "FALLBACK"}\n`);

    const results = {};

    for (const query of testQueries) {
        console.log("--------------------------------------------------------------------------------");
        console.log(`🔎 TESTING QUERY: "${query}"`);
        console.log("--------------------------------------------------------------------------------");

        // 1. Test findGenericAlternatives
        console.log(`\n  [1] findGenericAlternatives("${query}"):`);
        let altResult = null;
        try {
            altResult = await findGenericAlternatives(query);
            if (altResult.brandedMedicine) {
                console.log(`      ✔ Branded Resolved : "${altResult.brandedMedicine.brandName}" (MRP: ₹${altResult.brandedMedicine.mrp})`);
                console.log(`        Manufacturer     : ${altResult.brandedMedicine.manufacturer}`);
                console.log(`        Dosage Form      : ${altResult.brandedMedicine.dosageForm} | Pack: ${altResult.brandedMedicine.packSize}`);
                console.log(`        Composition      : ${altResult.brandedMedicine.composition.map(c => `${c.saltName} ${c.strength}`).join(" + ")}`);
            } else {
                console.log(`      ❌ Branded NOT found for "${query}"`);
            }

            if (altResult.alternatives && altResult.alternatives.length > 0) {
                console.log(`      ✔ Matching Generics: ${altResult.alternatives.length} alternative(s) found:`);
                altResult.alternatives.forEach((a, i) => {
                    console.log(`        (${i + 1}) Generic Name  : ${a.medicine.medicineName}`);
                    console.log(`            PMBJP Code    : ${a.medicine.pmBjpCode || a.medicine.pmbjpCode}`);
                    console.log(`            Price         : ₹${a.medicine.price} | Match: ${a.matchClassification}`);
                    console.log(`            Composition   : ${(a.medicine.composition || []).map(c => `${c.saltName} ${c.strength}`).join(" + ")}`);
                });
            } else {
                console.log(`      ⚠ No generic alternatives returned.`);
            }
        } catch (err) {
            console.error(`      ❌ Error in findGenericAlternatives: ${err.message}`);
        }

        // 2. Test GET /api/medicines/search?q=...
        console.log(`\n  [2] GET /api/medicines/search?q=${encodeURIComponent(query)}:`);
        try {
            const res = await fetch(`${baseUrl}/api/medicines/search?q=${encodeURIComponent(query)}`);
            const data = await res.json();
            const brandedList = data.results?.brandedMedicines || [];
            const genericList = data.results?.genericMedicines || [];

            console.log(`      Status : ${res.status} OK`);
            console.log(`      Branded Results (${brandedList.length}):`);
            brandedList.slice(0, 3).forEach((b, i) => {
                console.log(`        [${i + 1}] "${b.brandName}" (${(b.composition || []).map(c => `${c.saltName} ${c.strength}`).join(" + ")})`);
            });

            console.log(`      Generic Results (${genericList.length}):`);
            genericList.slice(0, 5).forEach((g, i) => {
                console.log(`        [${i + 1}] "${g.medicineName}" [${g.pmBjpCode || g.pmbjpCode}] (${(g.composition || []).map(c => `${c.saltName} ${c.strength}`).join(" + ")})`);
            });

            // Tightening validation
            if (query === "Pan-D") {
                const looseHits = genericList.filter(g =>
                    /omeprazole|esomeprazole/i.test(g.medicineName) ||
                    (g.composition || []).some(c => /omeprazole|esomeprazole/i.test(c.saltName))
                );
                if (looseHits.length === 0) {
                    console.log(`      ✔ TIGHTENING CONFIRMED: 0 loose Omeprazole/Esomeprazole hits returned for Pan-D!`);
                } else {
                    console.log(`      ❌ FAILED TIGHTENING: Found ${looseHits.length} loose hits:`, looseHits.map(h => h.medicineName));
                }
            }

            results[query] = {
                brandedFound: !!altResult?.brandedMedicine,
                brandedName: altResult?.brandedMedicine?.brandName,
                alternativesCount: altResult?.alternatives?.length || 0,
                searchBrandedCount: brandedList.length,
                searchGenericCount: genericList.length
            };
        } catch (err) {
            console.error(`      ❌ Error in GET /api/medicines/search: ${err.message}`);
        }
        console.log("\n");
    }

    server.close();

    console.log("================================================================================");
    console.log(" SUMMARY OF VERIFICATION RESULTS");
    console.log("================================================================================");
    console.table(results);

    process.exit(0);
}

runVerification().catch(err => {
    console.error("Verification failed:", err);
    process.exit(1);
});
