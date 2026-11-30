const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "jansync_rx_jwt_secret_mca_default_key_2026";

async function authMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Authentication required. Please include a valid Bearer token in the Authorization header."
            });
        }

        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, JWT_SECRET);

        const user = await User.findById(decoded.id).select("-passwordHash");
        if (!user) {
            return res.status(401).json({ message: "Invalid authentication session. User no longer exists." });
        }

        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({
            message: "Authentication token is invalid or has expired.",
            error: error.message
        });
    }
}

module.exports = authMiddleware;
