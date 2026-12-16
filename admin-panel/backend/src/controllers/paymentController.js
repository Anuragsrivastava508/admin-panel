const crypto = require("crypto");
const prisma = require("../config/db");

// GET /api/payments
async function getPayments(req, res, next) {
  try {
    const search = req.query.search || "";
    const status = req.query.status || "";

    const where = {};
    if (status && status !== "ALL") {
      where.paymentStatus = status;
    }

    if (search) {
      where.OR = [
        { transactionId: { contains: search } },
        { booking: { pnr: { contains: search } } },
        { booking: { customer: { name: { contains: search } } } },
      ];
    }

    const payments = await prisma.payment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        booking: {
          include: {
            customer: true,
            vehicle: true,
          },
        },
      },
    });

    return res.status(200).json({ success: true, payments });
  } catch (error) {
    next(error);
  }
}

// POST /api/payments
async function createPayment(req, res, next) {
  try {
    const { bookingId, amount, paymentMethod, paymentStatus, referenceNote } = req.body;
    const parsedAmount = Number(amount);
    const resolvedStatus = String(paymentStatus || "PAID").toUpperCase();

    if (
      !bookingId ||
      amount === undefined ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      return res.status(400).json({ error: "Booking ID and valid positive amount are required" });
    }

    if (typeof paymentMethod !== "string" || !paymentMethod.trim()) {
      return res.status(400).json({ error: "Payment method is required" });
    }

    if (!["PAID", "PENDING", "FAILED"].includes(resolvedStatus)) {
      return res.status(400).json({ error: "Payment status must be PAID, PENDING, or FAILED" });
    }

    const transactionId = "TXN-" + crypto.randomBytes(6).toString("hex").toUpperCase();
    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
      });

      if (!booking) {
        return { errorStatus: 404, error: "Booking not found" };
      }

      if (resolvedStatus === "PAID") {
        const paidPayments = await tx.payment.findMany({
          where: { bookingId, paymentStatus: "PAID" },
          select: { amount: true },
        });
        const paymentsTotal = paidPayments.reduce((sum, payment) => sum + Number(payment.amount), 0);
        const paidBefore = Math.max(Number(booking.advancePaid), paymentsTotal);
        const outstanding = Math.max(0, Number(booking.totalAmount) - paidBefore);

        if (parsedAmount > outstanding + 0.01) {
          return { errorStatus: 400, error: "Payment exceeds the remaining booking balance" };
        }

        const totalPaid = paidBefore + parsedAmount;
        await tx.booking.update({
          where: { id: bookingId },
          data: {
            advancePaid: totalPaid,
            paymentStatus: totalPaid + 0.01 >= Number(booking.totalAmount) ? "PAID" : "PARTIAL",
          },
        });
        await tx.systemNotification.create({
          data: {
            title: `Payment received: ${booking.pnr}`,
            message: `${paymentMethod.trim()} payment of ₹${parsedAmount.toLocaleString("en-IN")} recorded`,
            type: "PAYMENT",
            link: "/payments",
          },
        });
      }

      const payment = await tx.payment.create({
        data: {
          transactionId,
          bookingId,
          amount: parsedAmount,
          paymentMethod: paymentMethod.trim(),
          paymentStatus: resolvedStatus,
          referenceNote: typeof referenceNote === "string" ? referenceNote.trim() || null : null,
        },
        include: {
          booking: {
            include: {
              customer: true,
            },
          },
        },
      });

      return { payment };
    });

    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ error: result.error });
    }

    return res.status(201).json({ success: true, payment: result.payment });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getPayments,
  createPayment,
};
