const express = require("express");
const router = express.Router();
const statsController = require("../controllers/statsController");
const { protectAdmin } = require("../middleware/authMiddleware");

router.get("/", protectAdmin, statsController.getStats);

module.exports = router;
