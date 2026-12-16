const express = require("express");
const router = express.Router();
const odometerController = require("../controllers/odometerController");
const { protectAdmin } = require("../middleware/authMiddleware");

// Odometer logs contain trip and driver activity.
router.use(protectAdmin);

router.get("/", odometerController.getOdometerLogs);
router.post("/", odometerController.createOdometerLog);

module.exports = router;
