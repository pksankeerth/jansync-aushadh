const express = require("express");
const dotenv = require("dotenv");
const path = require("path");
const cors = require("cors");

const connectDB = require("./config/db");

const BrandedMedicine = require("./models/BrandedMedicine");
const GenericMedicine = require("./models/GenericMedicine");
const KendraStore = require("./models/KendraStore");

const medicineRoutes = require("./routes/medicineRoutes");
const kendraRoutes = require("./routes/kendraRoutes");
const authRoutes = require("./routes/authRoutes");
const ocrRoutes = require("./routes/ocrRoutes");

dotenv.config({ path: path.join(__dirname, ".env") });
dotenv.config();

const app = express();

const PORT = process.env.PORT || 5000;

// CORS configuration supporting local development and production deployments (Vercel/Render)
const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
    "http://127.0.0.1:5175",
    "http://127.0.0.1:3000",
    process.env.CLIENT_URL
].filter(Boolean);

app.use(
    cors({
        origin: function (origin, callback) {
            if (!origin) return callback(null, true);
            const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
            if (isLocal || allowedOrigins.includes(origin) || process.env.NODE_ENV !== "production") {
                return callback(null, true);
            }
            return callback(new Error("CORS policy violation"));
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"]
    })
);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/medicines", medicineRoutes);
app.use("/api/kendras", kendraRoutes);
app.use("/api/ocr", ocrRoutes);

// Test route
app.get("/api/test", (req, res) => {
    res.json({
        message: "JanSync backend server is running successfully!",
        environment: process.env.NODE_ENV || "development"
    });
});

// Connect to MongoDB Atlas
connectDB();

// Start server if run directly
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(
            `JanSync backend running on http://localhost:${PORT}`
        );
    });
}

module.exports = app;
