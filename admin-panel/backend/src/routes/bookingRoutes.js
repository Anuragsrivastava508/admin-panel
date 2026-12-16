const express = require("express");
const router = express.Router();
const bookingController = require("../controllers/bookingController");
const { protectAdmin, optionalAuth } = require("../middleware/authMiddleware");
const createPublicSubmissionLimiter = require("../middleware/publicSubmissionLimiter");
const publicSubmissionLimiter = createPublicSubmissionLimiter();

// Booking records contain customer details and are admin-only.
router.get("/", protectAdmin, bookingController.getBookings);

// POST create booking (accessible by public website forms and admin desk)
router.post("/", optionalAuth, publicSubmissionLimiter, bookingController.createBooking);

router.get("/:id", protectAdmin, bookingController.getBookingById);

// PATCH update booking status / fields (admin protected)
router.patch("/:id", protectAdmin, bookingController.updateBooking);

// DELETE booking (admin protected)
router.delete("/:id", protectAdmin, bookingController.deleteBooking);

module.exports = router;
