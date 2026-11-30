const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.join(__dirname, "../.env") });

const BrandedMedicine = require("../models/BrandedMedicine");
const GenericMedicine = require("../models/GenericMedicine");
const { createNormalizedKey } = require("../utils/normalizeMedicine");

const brandedSeedData = [
    {
        brandName: "TestMedicine",
        manufacturer: "JanSync Test Labs",
        composition: [
            { saltName: "Paracetamol", strength: "500mg" }
        ],
        dosageForm: "Tablet",
        packSize: "10 tablets",
        mrp: 50.0,
        dataSource: "EXISTING_TEST_RECORD",
        verificationStatus: "UNVERIFIED",
        notes: "Baseline MCA project test record"
    },
    {
        brandName: "Crocin 500",
        manufacturer: "GlaxoSmithKline Pharmaceuticals Ltd",
        composition: [
            { saltName: "Paracetamol", strength: "500mg" }
        ],
        dosageForm: "Tablet",
        packSize: "15 tablets",
        mrp: 32.5,
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Standard single-salt oral tablet test case"
    },
    {
        brandName: "Dolo 650",
        manufacturer: "Micro Labs Ltd",
        composition: [
            { saltName: "Paracetamol", strength: "650mg" }
        ],
        dosageForm: "Tablet",
        packSize: "15 tablets",
        mrp: 34.0,
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Different-pack-size comparison test case against 10-pack generic"
    },
    {
        brandName: "Augmentin 625 Duo",
        manufacturer: "GlaxoSmithKline Pharmaceuticals Ltd",
        composition: [
            { saltName: "Amoxicillin", strength: "500mg" },
            { saltName: "Clavulanic Acid", strength: "125mg" }
        ],
        dosageForm: "Tablet",
        packSize: "10 tablets",
        mrp: 204.0,
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Order-independent multi-salt combination test case"
    },
    {
        brandName: "Glucophage 500",
        manufacturer: "Merck Healthcare",
        composition: [
            { saltName: "Metformin Hydrochloride", strength: "0.5 g" }
        ],
        dosageForm: "Tablet",
        packSize: "10 tablets",
        mrp: 38.0,
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Unit conversion test case (0.5g == 500mg)"
    },
    {
        brandName: "Calpol Peadiatric",
        manufacturer: "GlaxoSmithKline Pharmaceuticals Ltd",
        composition: [
            { saltName: "Paracetamol", strength: "250mg/5ml" }
        ],
        dosageForm: "Syrup",
        packSize: "60 ml",
        mrp: 46.0,
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Dosage-form mismatch verification test (Syrup vs Tablet)"
    },
    {
        brandName: "Amlong 5",
        manufacturer: "Micro Labs Ltd",
        composition: [
            { saltName: "Amlodipine Besylate", strength: "5mg" }
        ],
        dosageForm: "Tablet",
        packSize: "15 tablets",
        mrp: 45.0,
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Salt alias test case (Amlodipine Besylate -> Amlodipine)"
    }
];

const genericSeedData = [
    {
        medicineName: "Paracetamol 500mg (10s)",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            { saltName: "Paracetamol", strength: "500mg" }
        ],
        dosageForm: "Tablet",
        packSize: "10 tablets",
        price: 7.5,
        pmBjpCode: "PMBJP00042",
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Jan Aushadhi standard paracetamol sample"
    },
    {
        medicineName: "Paracetamol 500mg (15s)",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            { saltName: "Paracetamol", strength: "500mg" }
        ],
        dosageForm: "Tablet",
        packSize: "15 tablets",
        price: 11.0,
        pmBjpCode: "PMBJP00043",
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Comparable 15-pack generic"
    },
    {
        medicineName: "Paracetamol 650mg",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            { saltName: "Paracetamol", strength: "650mg" }
        ],
        dosageForm: "Tablet",
        packSize: "10 tablets",
        price: 10.0,
        pmBjpCode: "PMBJP00088",
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Generic 10-pack (will test pack-size incomparability against 15-pack branded)"
    },
    {
        medicineName: "Amoxycillin and Potassium Clavulanate 625mg",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            { saltName: "Potassium Clavulanate", strength: "125 mg" },
            { saltName: "Amoxycillin", strength: "500 mg" }
        ],
        dosageForm: "Tablet",
        packSize: "10 tablets",
        price: 65.0,
        pmBjpCode: "PMBJP00155",
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Order-independent multi-salt match for Augmentin"
    },
    {
        medicineName: "Metformin 500mg",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            { saltName: "Metformin", strength: "500 mg" }
        ],
        dosageForm: "Tablet",
        packSize: "10 tablets",
        price: 7.0,
        pmBjpCode: "PMBJP00215",
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Generic matching 0.5g Glucophage via unit normalization"
    },
    {
        medicineName: "Paracetamol Paediatric Oral Suspension",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            { saltName: "Paracetamol", strength: "250mg/5ml" }
        ],
        dosageForm: "Syrup",
        packSize: "60 ml",
        price: 18.0,
        pmBjpCode: "PMBJP00310",
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Liquid oral formulation generic"
    },
    {
        medicineName: "Amlodipine 5mg",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            { saltName: "Amlodipine", strength: "5mg" }
        ],
        dosageForm: "Tablet",
        packSize: "15 tablets",
        price: 8.5,
        pmBjpCode: "PMBJP00120",
        dataSource: "SAMPLE_SEED_DATA",
        verificationStatus: "UNVERIFIED",
        notes: "Single salt generic for Amlong 5"
    }
];

async function seedMedicines() {
    try {
        console.log("Connecting to MongoDB Atlas...");
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Connected to MongoDB Atlas!");

        console.log("Seeding Branded Medicines (idempotent upsert)...");
        for (const record of brandedSeedData) {
            record.normalizedKey = createNormalizedKey(record);
            record.lastVerifiedAt = new Date();
            await BrandedMedicine.findOneAndUpdate(
                { brandName: record.brandName },
                { $set: record },
                { upsert: true, new: true }
            );
            console.log(`  ✔ Branded: ${record.brandName}`);
        }

        console.log("Seeding Generic Medicines (idempotent upsert)...");
        for (const record of genericSeedData) {
            record.normalizedKey = createNormalizedKey(record);
            record.lastVerifiedAt = new Date();
            await GenericMedicine.findOneAndUpdate(
                { medicineName: record.medicineName },
                { $set: record },
                { upsert: true, new: true }
            );
            console.log(`  ✔ Generic: ${record.medicineName}`);
        }

        console.log("\n✅ All seed medicines successfully inserted/updated!");
        process.exit(0);
    } catch (err) {
        console.error("❌ Seeding failed:", err.message);
        process.exit(1);
    }
}

seedMedicines();
