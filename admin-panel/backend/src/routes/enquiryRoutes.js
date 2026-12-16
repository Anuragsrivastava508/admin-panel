const express = require("express");
const router = express.Router();
const enquiryController = require("../controllers/enquiryController");
const { protectAdmin, optionalAuth } = require("../middleware/authMiddleware");
const createPublicSubmissionLimiter = require("../middleware/publicSubmissionLimiter");
const publicSubmissionLimiter = createPublicSubmissionLimiter();

// Enquiries contain personal contact details and are admin-only.
router.get("/", protectAdmin, enquiryController.getEnquiries);

// POST create inquiry/lead (from website or admin)
router.post("/", optionalAuth, publicSubmissionLimiter, enquiryController.createEnquiry);

router.get("/:id", protectAdmin, enquiryController.getEnquiryById);

// PATCH update inquiry status, notes, retry WhatsApp
router.patch("/:id", protectAdmin, enquiryController.updateEnquiry);

// DELETE inquiry
router.delete("/:id", protectAdmin, enquiryController.deleteEnquiry);

module.exports = router;
