require('dotenv').config();
const mongoose = require('mongoose');
const express = require('express');
const medicineRoutes = require('../routes/medicineRoutes');

const app = express();
app.use(express.json());
app.use('/api/medicines', medicineRoutes);

async function run() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB Atlas\n");

    const server = await new Promise((resolve) => {
        const s = app.listen(0, () => resolve(s));
    });
    const port = server.address().port;

    const testCases = [
        {
            category: "Pure Brand Query",
            query: "Augmentin",
            expectedIntent: "brand"
        },
        {
            category: "Pure Salt Query",
            query: "Paracetamol",
            expectedIntent: "generic"
        },
        {
            category: "Pure Salt Query with Strength",
            query: "Paracetamol 650",
            expectedIntent: "generic"
        },
        {
            category: "Commercial Retail Brand with Strength",
            query: "Dolo 650",
            expectedIntent: "brand"
        },
        {
            category: "Pure Salt Query (Different Salt)",
            query: "Amoxicillin",
            expectedIntent: "generic"
        }
    ];

    let allPassed = true;

    for (const tc of testCases) {
        const start = Date.now();
        const res = await fetch(`http://127.0.0.1:${port}/api/medicines/search?q=${encodeURIComponent(tc.query)}`);
        const duration = Date.now() - start;
        const json = await res.json();

        console.log(`------------------------------------------------------------`);
        console.log(`[${tc.category}] Query: "${tc.query}"`);
        console.log(`  Response Time: ${duration}ms`);
        console.log(`  searchIntent: "${json.searchIntent}" (Expected: "${tc.expectedIntent}")`);

        const intentMatch = json.searchIntent === tc.expectedIntent;
        if (!intentMatch) {
            console.error(`  FAIL: Expected searchIntent ${tc.expectedIntent}, got ${json.searchIntent}`);
            allPassed = false;
        } else {
            console.log(`  PASS: Intent correctly classified as "${json.searchIntent}"`);
        }

        const brands = json.results?.brandedMedicines || [];
        const generics = json.results?.genericMedicines || [];
        console.log(`  Results: ${brands.length} branded, ${generics.length} generic`);

        // Verify savings math on branded items
        for (const b of brands.slice(0, 3)) {
            if (b.exactGenericMatchCount > 0 && b.bestGenericPreview) {
                const preview = b.bestGenericPreview;
                const expectedSavings = Number(Math.max(0, b.mrp - preview.price).toFixed(2));
                const expectedPercent = b.mrp > 0 ? Math.round((expectedSavings / b.mrp) * 100) : 0;

                const savingsMatch = Math.abs(preview.savingsAmount - expectedSavings) < 0.05;
                const percentMatch = preview.savingsPercent === expectedPercent;

                if (!savingsMatch || !percentMatch) {
                    console.error(`  FAIL Math: Brand "${b.brandName}" (MRP ${b.mrp}): preview says ₹${preview.savingsAmount} (${preview.savingsPercent}%), expected ₹${expectedSavings} (${expectedPercent}%)`);
                    allPassed = false;
                } else {
                    console.log(`  PASS Math: "${b.brandName}" MRP: ₹${b.mrp} -> Generic "${preview.medicineName}" (PMBJP: ${preview.pmBjpCode}) ₹${preview.price} | Saved: ₹${preview.savingsAmount} (${preview.savingsPercent}%)`);
                }
            } else {
                console.log(`  INFO: "${b.brandName}" has no PMBJP match (exactGenericMatchCount: 0)`);
            }
        }
    }

    server.close();
    await mongoose.disconnect();

    console.log(`\n============================================================`);
    if (allPassed) {
        console.log("ALL VERIFICATION SUITE TESTS PASSED SUCCESSFULLY!");
    } else {
        console.error("SOME VERIFICATION TESTS FAILED!");
        process.exit(1);
    }
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});
