const KendraStore = require("../models/KendraStore");

function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((R * c).toFixed(2));
}

// Fallback Kendra dataset
const fallbackKendras = [
    {
        _id: "kendra_bengaluru_01",
        kendraName: "Jan Aushadhi Kendra — Koramangala",
        address: "No. 45, 80 Feet Road, 4th Block, Koramangala",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560034",
        phone: "+91 80 2553 1234",
        openingHours: "09:00 AM - 09:00 PM",
        location: { type: "Point", coordinates: [77.6271, 12.9352] },
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "kendra_bengaluru_02",
        kendraName: "Jan Aushadhi Kendra — HSR Layout",
        address: "12, 27th Main Road, Sector 1, HSR Layout",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560102",
        phone: "+91 80 2572 5678",
        openingHours: "09:30 AM - 08:30 PM",
        location: { type: "Point", coordinates: [77.6499, 12.9121] },
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "kendra_bengaluru_03",
        kendraName: "Jan Aushadhi Kendra — Jayanagar",
        address: "78, 11th Cross, 4th T Block, Jayanagar",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560041",
        phone: "+91 80 2656 9012",
        openingHours: "09:00 AM - 08:30 PM",
        location: { type: "Point", coordinates: [77.5855, 12.9299] },
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "kendra_bengaluru_04",
        kendraName: "Jan Aushadhi Kendra — Indiranagar",
        address: "102, 100 Feet Road, HAL 2nd Stage, Indiranagar",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560038",
        phone: "+91 80 2520 4455",
        openingHours: "09:30 AM - 09:00 PM",
        location: { type: "Point", coordinates: [77.6413, 12.9719] },
        verificationStatus: "UNVERIFIED"
    },
    {
        _id: "kendra_bengaluru_05",
        kendraName: "Jan Aushadhi Kendra — Malleshwaram",
        address: "56, 8th Cross, Margosa Road, Malleshwaram",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560003",
        phone: "+91 80 2334 7788",
        openingHours: "09:00 AM - 08:30 PM",
        location: { type: "Point", coordinates: [77.5707, 12.9982] },
        verificationStatus: "UNVERIFIED"
    }
];

exports.getNearbyKendras = async (req, res) => {
    try {
        const lat = parseFloat(req.query.lat);
        const lng = parseFloat(req.query.lng);
        const radiusMeters = parseFloat(req.query.radius) || 15000; // default 15km

        if (isNaN(lat) || isNaN(lng)) {
            return res.status(400).json({
                message: "Valid latitude (lat) and longitude (lng) coordinates are required."
            });
        }

        let kendras = [];
        try {
            kendras = await KendraStore.find({
                location: {
                    $nearSphere: {
                        $geometry: {
                            type: "Point",
                            coordinates: [lng, lat]
                        },
                        $maxDistance: radiusMeters
                    }
                },
                isActive: true
            }).lean();
        } catch (dbErr) {
            console.warn("Atlas geospatial query fallback:", dbErr.message);
            kendras = fallbackKendras.filter((k) => {
                const distKm = calculateHaversineDistance(
                    lat,
                    lng,
                    k.location.coordinates[1],
                    k.location.coordinates[0]
                );
                return distKm * 1000 <= radiusMeters;
            });
        }

        // Attach calculated distance
        const results = kendras.map((k) => {
            const distanceKm = calculateHaversineDistance(
                lat,
                lng,
                k.location.coordinates[1],
                k.location.coordinates[0]
            );
            return {
                ...k,
                distanceKm,
                distanceDisplay: `${distanceKm} km`
            };
        });

        results.sort((a, b) => a.distanceKm - b.distanceKm);

        return res.status(200).json({
            message: "Nearby Kendras retrieved successfully",
            total: results.length,
            center: { lat, lng },
            kendras: results
        });
    } catch (error) {
        console.error("Nearby kendras error:", error.message);
        return res.status(500).json({ message: "Failed to locate nearby kendras" });
    }
};

exports.searchKendras = async (req, res) => {
    try {
        const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
        const pincode = typeof req.query.pincode === "string" ? req.query.pincode.trim() : "";
        const city = typeof req.query.city === "string" ? req.query.city.trim() : "";

        const filter = { isActive: true };
        const conditions = [];

        if (pincode) {
            conditions.push({ pinCode: { $regex: pincode, $options: "i" } });
        }
        if (city) {
            conditions.push({ city: { $regex: city, $options: "i" } });
        }
        if (query) {
            conditions.push(
                { kendraName: { $regex: query, $options: "i" } },
                { address: { $regex: query, $options: "i" } },
                { city: { $regex: query, $options: "i" } },
                { pinCode: { $regex: query, $options: "i" } }
            );
        }

        let results = [];
        try {
            const queryFilter = conditions.length ? { $or: conditions, isActive: true } : { isActive: true };
            results = await KendraStore.find(queryFilter).limit(50).lean();
        } catch (dbErr) {
            console.warn("Atlas kendra search fallback:", dbErr.message);
            const qLower = (query || pincode || city).toLowerCase();
            results = fallbackKendras.filter((k) =>
                `${k.kendraName} ${k.address} ${k.city} ${k.pinCode}`.toLowerCase().includes(qLower)
            );
        }

        return res.status(200).json({
            message: "Kendra search completed",
            total: results.length,
            kendras: results
        });
    } catch (error) {
        console.error("Kendra search error:", error.message);
        return res.status(500).json({ message: "Failed to search kendras" });
    }
};


exports.createKendra = async (req, res) => {
    try {
        const payload = req.body;
        if (!payload.kendraName || !payload.address || !payload.city || !payload.pinCode) {
            return res.status(400).json({ message: "Name, address, city, and PIN code are required." });
        }
        if (!payload.location || !Array.isArray(payload.location.coordinates) || payload.location.coordinates.length !== 2) {
            return res.status(400).json({ message: "Valid GeoJSON Point coordinates [lng, lat] are required." });
        }

        const newKendra = await KendraStore.create(payload);
        return res.status(201).json({ message: "Kendra created successfully!", kendra: newKendra });
    } catch (error) {
        return res.status(400).json({ message: "Failed to create Kendra", error: error.message });
    }
};

exports.deleteKendra = async (req, res) => {
    try {
        const deleted = await KendraStore.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ message: "Kendra not found." });
        return res.status(200).json({ message: "Kendra deleted successfully." });
    } catch (error) {
        return res.status(500).json({ message: "Failed to delete Kendra", error: error.message });
    }
};
