const prisma = require("../config/db");
const testimonialStatuses = new Set(["PENDING", "APPROVED", "REJECTED", "HIDDEN"]);

function parseReviewDate(value) {
  if (typeof value !== "string" || !value.trim()) return null;

  const normalized = value.trim();
  const isCalendarDate = /^\d{4}-\d{2}-\d{2}$/.test(normalized);
  const date = new Date(isCalendarDate ? `${normalized}T00:00:00.000Z` : normalized);
  if (!Number.isFinite(date.getTime())) return null;
  if (isCalendarDate && date.toISOString().slice(0, 10) !== normalized) return null;
  return date;
}

// GET /api/testimonials, /api/reviews
async function getTestimonials(req, res, next) {
  try {
    const isAdmin = Boolean(req.admin);
    const testimonials = await prisma.testimonial.findMany({
      where: isAdmin ? undefined : { status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      ...(isAdmin
        ? {}
        : {
            select: {
              id: true,
              customerName: true,
              location: true,
              circuit: true,
              rating: true,
              content: true,
              vehicleUsed: true,
              featured: true,
              reviewDate: true,
            },
          }),
    });

    return res.status(200).json({ success: true, testimonials, reviews: testimonials });
  } catch (error) {
    next(error);
  }
}

// POST /api/testimonials, /api/reviews
async function createTestimonial(req, res, next) {
  try {
    const {
      customerName,
      location,
      circuit,
      rating,
      content,
      vehicleUsed,
      featured,
      status,
      reviewDate,
    } = req.body;

    if (
      typeof customerName !== "string" ||
      !customerName.trim() ||
      customerName.trim().length > 120 ||
      typeof content !== "string" ||
      !content.trim() ||
      content.length > 5000
    ) {
      return res.status(400).json({ error: "Customer name and content are required" });
    }
    for (const [field, value, maxLength] of [
      ["location", location, 160],
      ["circuit", circuit, 160],
      ["vehicleUsed", vehicleUsed, 120],
    ]) {
      if (value !== undefined && value !== null && (typeof value !== "string" || value.length > maxLength)) {
        return res.status(400).json({ error: `${field} must be text no longer than ${maxLength} characters` });
      }
    }

    const parsedRating = rating === undefined ? 5 : Number(rating);
    const normalizedStatus = status === undefined ? "APPROVED" : String(status).trim().toUpperCase();
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      return res.status(400).json({ error: "Rating must be a whole number from 1 to 5" });
    }
    if (!testimonialStatuses.has(normalizedStatus)) {
      return res.status(400).json({ error: "Unsupported testimonial status" });
    }
    let parsedReviewDate;
    if (reviewDate !== undefined) {
      parsedReviewDate = parseReviewDate(reviewDate);
      if (!parsedReviewDate) {
        return res.status(400).json({ error: "Review date must be valid" });
      }
    }

    const testimonial = await prisma.testimonial.create({
      data: {
        customerName: customerName.trim(),
        location: location ? location.trim() : "",
        circuit: circuit ? circuit.trim() : "",
        rating: parsedRating,
        content: content.trim(),
        vehicleUsed: vehicleUsed ? vehicleUsed.trim() : null,
        featured: featured !== undefined ? Boolean(featured) : true,
        status: normalizedStatus,
        ...(parsedReviewDate ? { reviewDate: parsedReviewDate } : {}),
      },
    });

    return res.status(201).json({ success: true, testimonial, review: testimonial });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/testimonials/:id, /api/reviews/:id
async function updateTestimonial(req, res, next) {
  try {
    const { status, featured, rating, content, customerName, location, circuit, vehicleUsed, reviewDate } = req.body;

    const data = {};
    if (status !== undefined) {
      if (typeof status !== "string" || !testimonialStatuses.has(status.trim().toUpperCase())) {
        return res.status(400).json({ error: "Unsupported testimonial status" });
      }
      data.status = status.trim().toUpperCase();
    }
    if (featured !== undefined) data.featured = Boolean(featured);
    if (rating !== undefined) {
      const parsedRating = Number(rating);
      if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        return res.status(400).json({ error: "Rating must be a whole number from 1 to 5" });
      }
      data.rating = parsedRating;
    }
    if (content !== undefined) {
      if (typeof content !== "string" || !content.trim() || content.length > 5000) {
        return res.status(400).json({ error: "Content must be non-empty text no longer than 5000 characters" });
      }
      data.content = content.trim();
    }
    if (customerName !== undefined) {
      if (typeof customerName !== "string" || !customerName.trim() || customerName.trim().length > 120) {
        return res.status(400).json({ error: "Customer name must be non-empty text no longer than 120 characters" });
      }
      data.customerName = customerName.trim();
    }
    for (const [field, value, maxLength] of [
      ["location", location, 160],
      ["circuit", circuit, 160],
      ["vehicleUsed", vehicleUsed, 120],
    ]) {
      if (value !== undefined) {
        if (value !== null && (typeof value !== "string" || value.length > maxLength)) {
          return res.status(400).json({ error: `${field} must be text no longer than ${maxLength} characters` });
        }
        data[field] = value === null ? null : value.trim();
      }
    }
    if (reviewDate !== undefined) {
      const parsedReviewDate = parseReviewDate(reviewDate);
      if (!parsedReviewDate) {
        return res.status(400).json({ error: "Review date must be valid" });
      }
      data.reviewDate = parsedReviewDate;
    }

    const updated = await prisma.testimonial.update({
      where: { id: req.params.id },
      data,
    });

    return res.status(200).json({ success: true, testimonial: updated, review: updated });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/testimonials/:id, /api/reviews/:id
async function deleteTestimonial(req, res, next) {
  try {
    await prisma.testimonial.delete({
      where: { id: req.params.id },
    });
    return res.status(200).json({ success: true, message: "Testimonial deleted successfully" });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getTestimonials,
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
};
