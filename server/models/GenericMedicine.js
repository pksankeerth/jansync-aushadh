const mongoose = require("mongoose");

const genericMedicineSchema = new mongoose.Schema(
    {
        medicineName: {
            type: String,
            required: true,
            trim: true
        },

        medicineNameLower: {
            type: String,
            trim: true
        },

        manufacturer: {
            type: String,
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

        price: {
            type: Number,
            required: true,
            min: 0
        },

        pmBjpCode: {
            type: String,
            trim: true,
            index: true
        },

        pmbjpCode: {
            type: String,
            trim: true,
            index: true
        },

        normalizedKey: {
            type: String,
            required: true,
            index: true
        },

        // Provenance & Clinical Safety Metadata
        dataSource: {
            type: String,
            default: "PMBJP_SAMPLE",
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

genericMedicineSchema.pre("save", function (next) {
    if (this.medicineName) {
        this.medicineNameLower = this.medicineName.toLowerCase();
    }
    next();
});

genericMedicineSchema.index({ medicineName: 1 });
genericMedicineSchema.index({ medicineNameLower: 1 });
genericMedicineSchema.index({ "composition.saltName": 1 });

module.exports = mongoose.model(
    "GenericMedicine",
    genericMedicineSchema
);
