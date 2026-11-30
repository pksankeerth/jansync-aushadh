const mongoose = require("mongoose");

const kendraStoreSchema = new mongoose.Schema(
    {
        kendraName: {
            type: String,
            required: true,
            trim: true
        },

        address: {
            type: String,
            required: true,
            trim: true
        },

        city: {
            type: String,
            required: true,
            trim: true
        },

        state: {
            type: String,
            required: true,
            trim: true
        },

        pinCode: {
            type: String,
            required: true,
            trim: true,
            index: true
        },

        phone: {
            type: String,
            trim: true
        },

        openingHours: {
            type: String,
            default: "09:30 AM - 08:30 PM",
            trim: true
        },

        location: {
            type: {
                type: String,
                enum: ["Point"],
                required: true
            },

            coordinates: {
                type: [Number], // [longitude, latitude]
                required: true
            }
        },

        isActive: {
            type: Boolean,
            default: true
        },

        // Provenance & Clinical Safety
        dataSource: {
            type: String,
            default: "SAMPLE_KENDRA_DIRECTORY",
            trim: true
        },

        verificationStatus: {
            type: String,
            enum: ["UNVERIFIED", "SOURCE_CHECKED", "VERIFIED", "OUTDATED"],
            default: "UNVERIFIED"
        }
    },

    {
        timestamps: true
    }
);

kendraStoreSchema.index({
    location: "2dsphere"
});

module.exports = mongoose.model(
    "KendraStore",
    kendraStoreSchema
);
