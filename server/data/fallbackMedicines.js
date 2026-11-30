/**
 * Fallback medicine dataset for development, testing, and offline resilience.
 * All entries are clearly designated with verificationStatus: 'UNVERIFIED'
 * per clinical safety guardrails.
 */

const fallbackBrandedMedicines = [
    {
        _id: "bm_test_001",
        brandName: "TestMedicine",
        manufacturer: "JanSync Test Laboratories",
        composition: [
            {
                saltName: "Paracetamol",
                strength: "500mg"
            }
        ],
        dosageForm: "Tablet",
        packSize: "10 Tablets",
        mrp: 35.0,
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "paracetamol", strength: "500mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "MANUAL_TEST_ENTRY",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "bm_crocin_001",
        brandName: "Crocin 500",
        manufacturer: "GlaxoSmithKline Pharmaceuticals Ltd",
        composition: [
            {
                saltName: "Paracetamol",
                strength: "500mg"
            }
        ],
        dosageForm: "Tablet",
        packSize: "15 Tablets",
        mrp: 32.5,
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "paracetamol", strength: "500mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "SAMPLE_CATALOGUE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "bm_dolo_001",
        brandName: "Dolo 650",
        manufacturer: "Micro Labs Ltd",
        composition: [
            {
                saltName: "Paracetamol",
                strength: "650mg"
            }
        ],
        dosageForm: "Tablet",
        packSize: "15 Tablets",
        mrp: 34.0,
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "paracetamol", strength: "650mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "SAMPLE_CATALOGUE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "bm_amlong_001",
        brandName: "Amlong 5",
        manufacturer: "Micro Labs Ltd",
        composition: [
            {
                saltName: "Amlodipine",
                strength: "5mg"
            }
        ],
        dosageForm: "Tablet",
        packSize: "15 Tablets",
        mrp: 45.0,
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "amlodipine", strength: "5mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "SAMPLE_CATALOGUE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "bm_glycomet_001",
        brandName: "Glycomet 500",
        manufacturer: "USV Private Limited",
        composition: [
            {
                saltName: "Metformin",
                strength: "500mg"
            }
        ],
        dosageForm: "Tablet",
        packSize: "20 Tablets",
        mrp: 48.0,
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "metformin", strength: "500mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "SAMPLE_CATALOGUE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "bm_zerodol_sp_001",
        brandName: "Zerodol-SP Tablet",
        manufacturer: "Ipca Laboratories Ltd",
        composition: [
            { saltName: "Aceclofenac", strength: "100mg" },
            { saltName: "Paracetamol", strength: "325mg" },
            { saltName: "Serratiopeptidase", strength: "15mg" }
        ],
        dosageForm: "Tablet",
        packSize: "10 Tablets",
        mrp: 118.3,
        normalizedKey: JSON.stringify({
            composition: [
                { saltName: "aceclofenac", strength: "100mg" },
                { saltName: "paracetamol", strength: "325mg" },
                { saltName: "serratiopeptidase", strength: "15mg" }
            ],
            dosageForm: "tablet"
        }),
        dataSource: "SAMPLE_CATALOGUE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "bm_shelcal_500_001",
        brandName: "Shelcal 500 Tablet",
        manufacturer: "Torrent Pharmaceuticals Ltd",
        composition: [
            { saltName: "Calcium Carbonate", strength: "500mg" },
            { saltName: "Vitamin D3", strength: "250IU" }
        ],
        dosageForm: "Tablet",
        packSize: "15 Tablets",
        mrp: 119.5,
        normalizedKey: JSON.stringify({
            composition: [
                { saltName: "calcium carbonate", strength: "500mg" },
                { saltName: "vitamin d3", strength: "250iu" }
            ],
            dosageForm: "tablet"
        }),
        dataSource: "SAMPLE_CATALOGUE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "bm_chymoral_forte_001",
        brandName: "Chymoral Forte Tablet",
        manufacturer: "Torrent Pharmaceuticals Ltd",
        composition: [
            { saltName: "Trypsin", strength: "100000AU" },
            { saltName: "Chymotrypsin", strength: "100000AU" }
        ],
        dosageForm: "Tablet",
        packSize: "20 Tablets",
        mrp: 423.4,
        normalizedKey: JSON.stringify({
            composition: [
                { saltName: "chymotrypsin", strength: "100000au" },
                { saltName: "trypsin", strength: "100000au" }
            ],
            dosageForm: "tablet"
        }),
        dataSource: "SAMPLE_CATALOGUE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "bm_uprise_d3_60k_001",
        brandName: "Uprise-D3 60K Capsule",
        manufacturer: "Alkem Laboratories Ltd",
        composition: [
            { saltName: "Vitamin D3", strength: "60000IU" }
        ],
        dosageForm: "Capsule",
        packSize: "8 Capsules",
        mrp: 293.67,
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "vitamin d3", strength: "60000iu" }],
            dosageForm: "capsule"
        }),
        dataSource: "SAMPLE_CATALOGUE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "bm_pan_d_001",
        brandName: "Pan-D Capsule PR",
        manufacturer: "Alkem Laboratories Ltd",
        composition: [
            { saltName: "Domperidone", strength: "30mg" },
            { saltName: "Pantoprazole", strength: "40mg" }
        ],
        dosageForm: "Capsule",
        packSize: "15 capsule pr",
        mrp: 199.0,
        normalizedKey: JSON.stringify({
            composition: [
                { saltName: "domperidone", strength: "30mg" },
                { saltName: "pantoprazole", strength: "40mg" }
            ],
            dosageForm: "capsule"
        }),
        dataSource: "SAMPLE_CATALOGUE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "bm_pantocid_40_001",
        brandName: "Pantocid 40 Tablet",
        manufacturer: "Sun Pharmaceutical Industries Ltd",
        composition: [
            { saltName: "Pantoprazole", strength: "40mg" }
        ],
        dosageForm: "Tablet",
        packSize: "15 Tablets",
        mrp: 187.0,
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "pantoprazole", strength: "40mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "SAMPLE_CATALOGUE",
        verificationStatus: "UNVERIFIED"
    }
];

const fallbackGenericMedicines = [
    {
        _id: "gm_para_500_10",
        medicineName: "Paracetamol 500mg",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            {
                saltName: "Paracetamol",
                strength: "500mg"
            }
        ],
        dosageForm: "Tablet",
        packSize: "10 Tablets",
        price: 7.5,
        pmBjpCode: "PMBJP00042",
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "paracetamol", strength: "500mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "PMBJP_SAMPLE_LIST",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "gm_para_500_15",
        medicineName: "Paracetamol 500mg (Strip of 15)",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            {
                saltName: "Paracetamol",
                strength: "500mg"
            }
        ],
        dosageForm: "Tablet",
        packSize: "15 Tablets",
        price: 11.0,
        pmBjpCode: "PMBJP00043",
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "paracetamol", strength: "500mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "PMBJP_SAMPLE_LIST",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "gm_para_650_15",
        medicineName: "Paracetamol 650mg",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            {
                saltName: "Paracetamol",
                strength: "650mg"
            }
        ],
        dosageForm: "Tablet",
        packSize: "15 Tablets",
        price: 13.5,
        pmBjpCode: "PMBJP00088",
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "paracetamol", strength: "650mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "PMBJP_SAMPLE_LIST",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "gm_amlo_5_15",
        medicineName: "Amlodipine 5mg",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            {
                saltName: "Amlodipine",
                strength: "5mg"
            }
        ],
        dosageForm: "Tablet",
        packSize: "15 Tablets",
        price: 8.0,
        pmBjpCode: "PMBJP00120",
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "amlodipine", strength: "5mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "PMBJP_SAMPLE_LIST",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "gm_met_500_20",
        medicineName: "Metformin 500mg",
        manufacturer: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana",
        composition: [
            {
                saltName: "Metformin",
                strength: "500mg"
            }
        ],
        dosageForm: "Tablet",
        packSize: "20 Tablets",
        price: 12.0,
        pmBjpCode: "PMBJP00215",
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "metformin", strength: "500mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "PMBJP_SAMPLE_LIST",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "gm_ja0009",
        medicineName: "Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg Tablets",
        manufacturer: "Jan Aushadhi (PMBJP)",
        composition: [
            { saltName: "Aceclofenac", strength: "100mg" },
            { saltName: "Paracetamol", strength: "325mg" },
            { saltName: "Serratiopeptidase", strength: "15mg" }
        ],
        dosageForm: "Tablet",
        packSize: "10 Tablets",
        price: 25.0,
        pmBjpCode: "JA0009",
        normalizedKey: JSON.stringify({
            composition: [
                { saltName: "aceclofenac", strength: "100mg" },
                { saltName: "paracetamol", strength: "325mg" },
                { saltName: "serratiopeptidase", strength: "15mg" }
            ],
            dosageForm: "tablet"
        }),
        dataSource: "PMBJP_REFERENCE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "gm_ja0012",
        medicineName: "Calcium Carbonate 500mg + Vitamin D3 250 IU Tablets",
        manufacturer: "Jan Aushadhi (PMBJP)",
        composition: [
            { saltName: "Calcium Carbonate", strength: "500mg" },
            { saltName: "Vitamin D3", strength: "250IU" }
        ],
        dosageForm: "Tablet",
        packSize: "15 Tablets",
        price: 14.0,
        pmBjpCode: "JA0012",
        normalizedKey: JSON.stringify({
            composition: [
                { saltName: "calcium carbonate", strength: "500mg" },
                { saltName: "vitamin d3", strength: "250iu" }
            ],
            dosageForm: "tablet"
        }),
        dataSource: "PMBJP_REFERENCE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "gm_ja0159",
        medicineName: "Trypsin + Chymotrypsin Tablets (100,000 AU)",
        manufacturer: "Jan Aushadhi (PMBJP)",
        composition: [
            { saltName: "Trypsin", strength: "100000 AU" },
            { saltName: "Chymotrypsin", strength: "100000 AU" }
        ],
        dosageForm: "Tablet",
        packSize: "10 Tablets",
        price: 45.0,
        pmBjpCode: "JA0159",
        normalizedKey: JSON.stringify({
            composition: [
                { saltName: "chymotrypsin", strength: "100000au" },
                { saltName: "trypsin", strength: "100000au" }
            ],
            dosageForm: "tablet"
        }),
        dataSource: "PMBJP_REFERENCE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "gm_ja0051",
        medicineName: "Cholecalciferol (Vitamin D3) Chewable Tablets 60,000 IU",
        manufacturer: "Jan Aushadhi (PMBJP)",
        composition: [
            { saltName: "Cholecalciferol", strength: "60000 IU" }
        ],
        dosageForm: "Tablet",
        packSize: "4 Tablets",
        price: 24.0,
        pmBjpCode: "JA0051",
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "vitamin d3", strength: "60000iu" }],
            dosageForm: "tablet"
        }),
        dataSource: "PMBJP_REFERENCE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "gm_ja0011",
        medicineName: "Pantoprazole 40mg + Domperidone 30mg SR Capsules",
        manufacturer: "Jan Aushadhi (PMBJP)",
        composition: [
            { saltName: "Pantoprazole", strength: "40mg" },
            { saltName: "Domperidone", strength: "30mg" }
        ],
        dosageForm: "Capsule",
        packSize: "10 Capsules",
        price: 19.5,
        pmBjpCode: "JA0011",
        normalizedKey: JSON.stringify({
            composition: [
                { saltName: "domperidone", strength: "30mg" },
                { saltName: "pantoprazole", strength: "40mg" }
            ],
            dosageForm: "capsule"
        }),
        dataSource: "PMBJP_REFERENCE",
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "gm_ja0010",
        medicineName: "Pantoprazole Gastro-resistant Tablets IP 40mg",
        manufacturer: "Jan Aushadhi (PMBJP)",
        composition: [
            { saltName: "Pantoprazole", strength: "40mg" }
        ],
        dosageForm: "Tablet",
        packSize: "10 Tablets",
        price: 13.0,
        pmBjpCode: "JA0010",
        normalizedKey: JSON.stringify({
            composition: [{ saltName: "pantoprazole", strength: "40mg" }],
            dosageForm: "tablet"
        }),
        dataSource: "PMBJP_REFERENCE",
        verificationStatus: "UNVERIFIED"
    }
];

module.exports = {
    fallbackBrandedMedicines,
    fallbackGenericMedicines
};
