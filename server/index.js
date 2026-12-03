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
  'http://localhost:5173',
  'https://jansyncaushadh.tech',
  'https://www.jansyncaushadh.tech',
  ...(process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map(u => u.trim()) : [])
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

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
