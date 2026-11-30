const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.join(__dirname, "../.env") });

const KendraStore = require("../models/KendraStore");

const sampleKendras = [
    {
        kendraName: "Pradhan Mantri Jan Aushadhi Kendra — Koramangala",
        address: "No. 45, 80 Feet Road, 4th Block, Koramangala",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560034",
        phone: "+91 80 2553 1234",
        openingHours: "09:00 AM - 09:00 PM",
        location: {
            type: "Point",
            coordinates: [77.6271, 12.9352] // [lng, lat]
        },
        isActive: true,
        dataSource: "PMBJP_SAMPLE_DIRECTORY",
        verificationStatus: "UNVERIFIED"
    },
    {
        kendraName: "Pradhan Mantri Jan Aushadhi Kendra — HSR Layout",
        address: "12, 27th Main Road, Sector 1, HSR Layout",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560102",
        phone: "+91 80 2572 5678",
        openingHours: "09:30 AM - 08:30 PM",
        location: {
            type: "Point",
            coordinates: [77.6499, 12.9121]
        },
        isActive: true,
        dataSource: "PMBJP_SAMPLE_DIRECTORY",
        verificationStatus: "UNVERIFIED"
    },
    {
        kendraName: "Pradhan Mantri Jan Aushadhi Kendra — Jayanagar",
        address: "78, 11th Cross, 4th T Block, Jayanagar",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560041",
        phone: "+91 80 2656 9012",
        openingHours: "09:00 AM - 08:30 PM",
        location: {
            type: "Point",
            coordinates: [77.5855, 12.9299]
        },
        isActive: true,
        dataSource: "PMBJP_SAMPLE_DIRECTORY",
        verificationStatus: "UNVERIFIED"
    },
    {
        kendraName: "Pradhan Mantri Jan Aushadhi Kendra — Indiranagar",
        address: "102, 100 Feet Road, HAL 2nd Stage, Indiranagar",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560038",
        phone: "+91 80 2520 4455",
        openingHours: "09:30 AM - 09:00 PM",
        location: {
            type: "Point",
            coordinates: [77.6413, 12.9719]
        },
        isActive: true,
        dataSource: "PMBJP_SAMPLE_DIRECTORY",
        verificationStatus: "UNVERIFIED"
    },
    {
        kendraName: "Pradhan Mantri Jan Aushadhi Kendra — Malleshwaram",
        address: "56, 8th Cross, Margosa Road, Malleshwaram",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560003",
        phone: "+91 80 2334 7788",
        openingHours: "09:00 AM - 08:30 PM",
        location: {
            type: "Point",
            coordinates: [77.5707, 12.9982]
        },
        isActive: true,
        dataSource: "PMBJP_SAMPLE_DIRECTORY",
        verificationStatus: "UNVERIFIED"
    },
    {
        kendraName: "Pradhan Mantri Jan Aushadhi Kendra — Connaught Place",
        address: "Block B, Radial Road 3, Connaught Place",
        city: "New Delhi",
        state: "Delhi",
        pinCode: "110001",
        phone: "+91 11 2334 1122",
        openingHours: "09:00 AM - 08:00 PM",
        location: {
            type: "Point",
            coordinates: [77.2185, 28.6315]
        },
        isActive: true,
        dataSource: "PMBJP_SAMPLE_DIRECTORY",
        verificationStatus: "UNVERIFIED"
    }
];

async function seedKendras() {
    try {
        console.log("Connecting to MongoDB Atlas...");
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Connected to MongoDB Atlas!");

        // Ensure 2dsphere index
        await KendraStore.collection.createIndex({ location: "2dsphere" });
        console.log("2dsphere geospatial index ensured on location.");

        console.log("Seeding Jan Aushadhi Kendras...");
        for (const record of sampleKendras) {
            await KendraStore.findOneAndUpdate(
                { kendraName: record.kendraName },
                { $set: record },
                { upsert: true, returnDocument: "after" }
            );
            console.log(`  ✔ Kendra: ${record.kendraName}`);
        }

        console.log("\n✅ All sample Kendras seeded successfully!");
        process.exit(0);
    } catch (err) {
        console.error("❌ Kendra seeding failed:", err.message);
        process.exit(1);
    }
}

seedKendras();
