const express = require("express");
const router = express.Router();
const websiteHandoffController = require("../controllers/websiteHandoffController");
const { protectAdmin } = require("../middleware/authMiddleware");

router.get("/", protectAdmin, websiteHandoffController.listUploads);
router.post(
  "/upload",
  protectAdmin,
  express.raw({ type: ["application/zip", "application/x-zip-compressed"], limit: "50mb" }),
  websiteHandoffController.uploadArchive
);
router.delete("/:id", protectAdmin, websiteHandoffController.deleteUpload);

module.exports = router;
