const prisma = require("../config/db");
const { sendAdminWhatsAppNotification } = require("../services/whatsappService");

const leadStatuses = new Set([
  "NEW",
  "CONTACTED",
  "FOLLOW_UP",
  "QUOTE_SENT",
  "CONFIRMED",
  "CANCELLED",
  "COMPLETED",
]);
const legacyLeadStatusMap = {
  CONVERTED: "CONFIRMED",
  CLOSED: "CANCELLED",
  RESOLVED: "COMPLETED",
};
const leadStatusFilterAliases = {
  CONFIRMED: ["CONFIRMED", "CONVERTED"],
  CANCELLED: ["CANCELLED", "CLOSED"],
  COMPLETED: ["COMPLETED", "RESOLVED"],
};

function parseDateFilter(value, field) {
  if (value === undefined) return { date: null };
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { error: `${field} must be a date in YYYY-MM-DD format` };
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return { error: `${field} must be a valid calendar date` };
  }

  return { date };
}

// GET /api/enquiries, /api/inquiries, /api/leads
async function getEnquiries(req, res, next) {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    if (req.query.search !== undefined && typeof req.query.search !== "string") {
      return res.status(400).json({ success: false, error: "search must be a string" });
    }
    if (req.query.status !== undefined && typeof req.query.status !== "string") {
      return res.status(400).json({ success: false, error: "status must be a string" });
    }
    if (status && status !== "ALL" && !leadStatuses.has(status) && !legacyLeadStatusMap[status]) {
      return res.status(400).json({ success: false, error: "Unsupported lead status filter" });
    }

    const from = parseDateFilter(req.query.from, "from");
    const to = parseDateFilter(req.query.to, "to");
    if (from.error) return res.status(400).json({ success: false, error: from.error });
    if (to.error) return res.status(400).json({ success: false, error: to.error });
    if (from.date && to.date && from.date > to.date) {
      return res.status(400).json({ success: false, error: "from must be on or before to" });
    }

    const where = {};
    if (status && status !== "ALL") {
      const canonicalStatus = legacyLeadStatusMap[status] || status;
      where.status = {
        in: leadStatusFilterAliases[canonicalStatus] || [canonicalStatus],
      };
    }

    if (from.date || to.date) {
      where.createdAt = {};
      if (from.date) where.createdAt.gte = from.date;
      if (to.date) {
        const toExclusive = new Date(to.date);
        toExclusive.setUTCDate(toExclusive.getUTCDate() + 1);
        where.createdAt.lt = toExclusive;
      }
    }

    if (search) {
      where.OR = [
        { id: { contains: search } },
        { name: { contains: search } },
        { phone: { contains: search } },
        { email: { contains: search } },
        { destinationCircuit: { contains: search } },
        { subject: { contains: search } },
      ];
    }

    const enquiries = await prisma.enquiry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        customer: true,
      },
    });

    return res.status(200).json({
      success: true,
      count: enquiries.length,
      enquiries,
      inquiries: enquiries,
      leads: enquiries,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/enquiries, /api/inquiries, /api/leads
async function createEnquiry(req, res, next) {
  try {
    const {
      name,
      phone,
      email,
      subject,
      service,
      message,
      travelDate,
      passengers,
      persons,
      pickupLocation,
      pickup,
      destination,
      destinationCircuit,
      vehicleChoice,
      vehicle,
      budget,
      estimatedFare,
      source,
    } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ success: false, error: "Please enter your full name" });
    }

    if (!phone || typeof phone !== "string") {
      return res.status(400).json({ success: false, error: "Please provide a valid contact number" });
    }

    if (name.trim().length > 120 || phone.trim().length > 40) {
      return res.status(400).json({ success: false, error: "Name or phone number is too long" });
    }

    const optionalTextLimits = {
      email: 254,
      subject: 160,
      service: 160,
      message: 2000,
      travelDate: 80,
      pickupLocation: 160,
      pickup: 160,
      destination: 160,
      destinationCircuit: 160,
      vehicleChoice: 120,
      vehicle: 120,
      source: 40,
    };
    for (const [field, maxLength] of Object.entries(optionalTextLimits)) {
      const value = req.body[field];
      if (value !== undefined && value !== null && typeof value !== "string") {
        return res.status(400).json({ success: false, error: `${field} must be a string` });
      }
      if (typeof value === "string" && value.trim().length > maxLength) {
        return res.status(400).json({ success: false, error: `${field} is too long` });
      }
    }

    for (const field of ["passengers", "persons", "budget", "estimatedFare"]) {
      const value = req.body[field];
      if (
        value !== undefined &&
        value !== null &&
        typeof value !== "string" &&
        typeof value !== "number"
      ) {
        return res.status(400).json({ success: false, error: `${field} must be text or a number` });
      }
      if (value !== undefined && value !== null && String(value).trim().length > 80) {
        return res.status(400).json({ success: false, error: `${field} is too long` });
      }
    }

    const cleanPhone = phone.replace(/[\s\-\(\)\+]/g, "");
    if (!/^\d{10,15}$/.test(cleanPhone)) {
      return res.status(400).json({ success: false, error: "Please enter a valid 10-digit phone number" });
    }

    const sanitizedEmail = email ? email.trim().toLowerCase() : null;
    if (sanitizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sanitizedEmail)) {
      return res.status(400).json({ success: false, error: "Please enter a valid email address" });
    }

    const rawSubject = (subject || service || destination || destinationCircuit || "Himalayan Tour Inquiry").trim();
    const resolvedDestination = (destination || destinationCircuit || pickupLocation || "Delhi NCR Circuit").trim();
    const resolvedPickup = (pickupLocation || pickup || "Delhi NCR").trim();
    const resolvedPassengers = String(passengers || persons || "1").trim();
    const resolvedVehicle = (vehicleChoice || vehicle || "Force Tempo Traveller").trim();
    const sanitizedName = name.trim().replace(/[<>]/g, "");
    let sanitizedMessage = message ? String(message).trim() : "";
    const resolvedSource = source && source.trim() ? source.trim() : "WEBSITE_FORM";

    let validTravelDate = null;
    if (travelDate) {
      const parsed = Date.parse(travelDate);
      if (isNaN(parsed)) {
        return res.status(400).json({ success: false, error: "Please enter a valid travel date" });
      }
      validTravelDate = new Date(parsed);
    }
    if (budget) {
      sanitizedMessage = sanitizedMessage ? `${sanitizedMessage} | Budget: ₹${budget}` : `Budget: ₹${budget}`;
    }
    if (sanitizedMessage.length > 2100) {
      return res.status(400).json({ success: false, error: "Message is too long" });
    }

    const parsedEstimatedFare =
      estimatedFare === undefined || estimatedFare === null || estimatedFare === ""
        ? null
        : Number(estimatedFare);
    if (parsedEstimatedFare !== null && (!Number.isFinite(parsedEstimatedFare) || parsedEstimatedFare < 0)) {
      return res.status(400).json({ success: false, error: "Estimated fare must be a valid non-negative number" });
    }

    // Duplicate check within 60s
    const sixtySecsAgo = new Date(Date.now() - 60000);
    const recentEnquiry = await prisma.enquiry.findFirst({
      where: {
        phone: phone.trim(),
        createdAt: { gte: sixtySecsAgo },
      },
    });

    if (recentEnquiry) {
      return res.status(200).json({
        success: true,
        message: "Your inquiry has been received successfully",
        inquiryId: recentEnquiry.id,
        crmStatus: "SUCCESS",
        whatsappStatus: recentEnquiry.whatsappStatus || "PENDING",
      });
    }

    // Generate formatted Sequential ID: INQ-YYYYMMDD-XXX
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "");
    const totalCount = await prisma.enquiry.count();
    let seqNum = totalCount + 1;
    let inquiryId = `INQ-${dateStr}-${String(seqNum).padStart(3, "0")}`;

    let exists = await prisma.enquiry.findUnique({ where: { id: inquiryId } });
    while (exists) {
      seqNum += 1;
      inquiryId = `INQ-${dateStr}-${String(seqNum).padStart(3, "0")}`;
      exists = await prisma.enquiry.findUnique({ where: { id: inquiryId } });
    }

    // Link or create customer
    let customer = await prisma.customer.findFirst({
      where: { phone: phone.trim() },
    });

    if (!customer) {
      try {
        customer = await prisma.customer.create({
          data: {
            name: sanitizedName,
            phone: phone.trim(),
            email: sanitizedEmail,
            city: resolvedPickup,
          },
        });
      } catch (custErr) {
        console.warn("Could not upsert customer record:", custErr.message);
      }
    }

    const enquiry = await prisma.enquiry.create({
      data: {
        id: inquiryId,
        customerId: customer ? customer.id : null,
        name: sanitizedName,
        phone: phone.trim(),
        email: sanitizedEmail,
        pickupLocation: resolvedPickup,
        destinationCircuit: resolvedDestination,
        subject: rawSubject,
        travelDate: validTravelDate,
        passengers: resolvedPassengers,
        vehicleChoice: resolvedVehicle,
        message: sanitizedMessage || null,
        estimatedFare: parsedEstimatedFare,
        status: "NEW",
        crmStatus: "SUCCESS",
        whatsappStatus: "PENDING",
        source: resolvedSource,
      },
    });

    let notificationStatus = "SENT";
    try {
      await prisma.systemNotification.create({
        data: {
          title: `New Inquiry: ${inquiryId}`,
          message: `${sanitizedName} requested ${rawSubject} (${phone.trim()})`,
          type: "ENQUIRY",
          link: "/enquiries",
        },
      });
    } catch (notificationError) {
      notificationStatus = "FAILED";
      console.error("[Enquiry Notification Error]:", notificationError.message);
    }

    // Send WhatsApp notification separately from enquiry persistence.
    let whatsappStatus = "FAILED";
    try {
      const waResult = await sendAdminWhatsAppNotification({
        inquiryId: enquiry.id,
        name: sanitizedName,
        phone: phone.trim(),
        email: sanitizedEmail,
        subject: rawSubject,
        pickupLocation: resolvedPickup,
        destination: resolvedDestination,
        destinationCircuit: resolvedDestination,
        travelDate: validTravelDate,
        passengers: resolvedPassengers,
        vehicleChoice: resolvedVehicle,
        message: sanitizedMessage,
        source: resolvedSource,
        createdAt: enquiry.createdAt,
      });

      whatsappStatus = waResult.status || "FAILED";
    } catch (waErr) {
      console.error("[WhatsApp Integration Catch]:", waErr.message);
      whatsappStatus = "FAILED";
    }

    try {
      await prisma.enquiry.update({
        where: { id: enquiry.id },
        data: { whatsappStatus },
      });
    } catch (statusError) {
      console.error("[Enquiry WhatsApp Status Update Error]:", statusError.message);
    }

    return res.status(201).json({
      success: true,
      message: "Inquiry submitted successfully",
      inquiryId: enquiry.id,
      crmStatus: "SUCCESS",
      notificationStatus,
      whatsappStatus,
      data: {
        inquiryId: enquiry.id,
        leadId: enquiry.id,
        status: enquiry.status,
        customerName: enquiry.name,
        phone: enquiry.phone,
        subject: enquiry.subject || enquiry.destinationCircuit,
        createdAt: enquiry.createdAt,
      },
      enquiry,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/enquiries/:id, /api/inquiries/:id
async function getEnquiryById(req, res, next) {
  try {
    const enquiry = await prisma.enquiry.findUnique({
      where: { id: req.params.id },
      include: { customer: true },
    });

    if (!enquiry) {
      return res.status(404).json({ success: false, error: "Inquiry not found" });
    }

    return res.status(200).json({
      success: true,
      enquiry,
      inquiry: enquiry,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/enquiries/:id, /api/inquiries/:id
async function updateEnquiry(req, res, next) {
  try {
    const { status, internalNotes, retryWhatsApp } = req.body;

    const existing = await prisma.enquiry.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Inquiry not found" });
    }

    const data = {};
    if (status !== undefined) {
      if (typeof status !== "string") {
        return res.status(400).json({ success: false, error: "status must be a string" });
      }
      const normalizedStatus = status.trim().toUpperCase();
      const canonicalStatus = legacyLeadStatusMap[normalizedStatus] || normalizedStatus;
      if (!leadStatuses.has(canonicalStatus)) {
        return res.status(400).json({ success: false, error: "Unsupported lead status" });
      }
      data.status = canonicalStatus;
    }
    if (internalNotes !== undefined) {
      if (typeof internalNotes !== "string" || internalNotes.length > 5000) {
        return res.status(400).json({
          success: false,
          error: "internalNotes must be text no longer than 5000 characters",
        });
      }
      data.internalNotes = internalNotes;
    }

    if (retryWhatsApp) {
      const waRes = await sendAdminWhatsAppNotification({
        name: existing.name,
        phone: existing.phone,
        email: existing.email,
        subject: existing.subject || existing.destinationCircuit,
        destinationCircuit: existing.destinationCircuit,
        travelDate: existing.travelDate,
        passengers: existing.passengers,
        message: existing.message,
        source: existing.source,
        createdAt: existing.createdAt,
      });

      data.whatsappStatus = waRes.status || "FAILED";
    }

    const updated = await prisma.enquiry.update({
      where: { id: req.params.id },
      data,
    });

    return res.status(200).json({
      success: true,
      message: "Inquiry updated successfully",
      enquiry: updated,
      inquiry: updated,
    });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/enquiries/:id, /api/inquiries/:id
async function deleteEnquiry(req, res, next) {
  try {
    await prisma.enquiry.delete({
      where: { id: req.params.id },
    });
    return res.status(200).json({ success: true, message: "Inquiry deleted successfully" });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getEnquiries,
  createEnquiry,
  getEnquiryById,
  updateEnquiry,
  deleteEnquiry,
};
