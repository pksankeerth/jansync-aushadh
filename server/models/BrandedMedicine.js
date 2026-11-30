const mongoose = require("mongoose");

const brandedMedicineSchema = new mongoose.Schema(
    {
        brandName: {
            type: String,
            required: true,
            trim: true
        },

        brandNameLower: {
            type: String,
            trim: true
        },

        manufacturer: {
            type: String,
            required: true,
            trim: true
        },

        composition: [
            {
                saltName: {
                    type: String,
                    required: true,
                    trim: true
                },

                strength: {
                    type: String,
                    required: true,
                    trim: true
                }
            }
        ],

        dosageForm: {
            type: String,
            required: true,
            trim: true
        },

        packSize: {
            type: String,
            trim: true
        },

        mrp: {
            type: Number,
            required: true,
            min: 0
        },

        normalizedKey: {
            type: String,
            required: true,
            index: true
        },

        // Provenance & Clinical Safety Metadata
        dataSource: {
            type: String,
            default: "MANUAL_ENTRY",
            trim: true
        },

        sourceReference: {
            type: String,
            trim: true
        },

        verificationStatus: {
            type: String,
            enum: ["UNVERIFIED", "SOURCE_CHECKED", "VERIFIED", "OUTDATED"],
            default: "UNVERIFIED",
            index: true
        },

        lastVerifiedAt: {
            type: Date
        },

        notes: {
            type: String,
            trim: true
        }
    },

    {
        timestamps: true
    }
);

brandedMedicineSchema.pre("save", function (next) {
    if (this.brandName) {
        this.brandNameLower = this.brandName.toLowerCase();
    }
    next();
});

brandedMedicineSchema.index({ brandName: 1 });
brandedMedicineSchema.index({ brandNameLower: 1 });
brandedMedicineSchema.index({ "composition.saltName": 1 });

module.exports = mongoose.model(
    "BrandedMedicine",
    brandedMedicineSchema
);
