const { rateLimit } = require("express-rate-limit");

function createPublicSubmissionLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => Boolean(req.admin),
    message: {
      success: false,
      error: "Too many submissions. Please try again later.",
    },
  });
}

module.exports = createPublicSubmissionLimiter;
