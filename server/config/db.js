const mongoose = require("mongoose");

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 5000
        });

        console.log("MongoDB connected successfully!");
    } catch (error) {
        console.error("MongoDB connection failed:");
        console.error(error.message);
        console.warn(
            "Atlas connection tip: Ensure your current public IP is whitelisted under Network Access in MongoDB Atlas (or use 0.0.0.0/0 for dev)."
        );
    }
};

module.exports = connectDB;
