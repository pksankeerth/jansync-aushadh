const express = require("express");
const {
    getNearbyKendras,
    searchKendras,
    createKendra,
    deleteKendra
} = require("../controllers/kendraController");
const authMiddleware = require("../middleware/authMiddleware");
const { requireRole } = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/nearby", getNearbyKendras);
router.get("/search", searchKendras);

// Protected Admin routes
router.post("/", authMiddleware, requireRole("ADMIN"), createKendra);
router.delete("/:id", authMiddleware, requireRole("ADMIN"), deleteKendra);

module.exports = router;
