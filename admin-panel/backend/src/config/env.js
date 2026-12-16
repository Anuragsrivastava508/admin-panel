const path = require("path");
const crypto = require("crypto");
const dotenv = require("dotenv");

// Load .env from backend root
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const nodeEnv = process.env.NODE_ENV || "development";
const jwtSecret =
  process.env.JWT_SECRET ||
  (nodeEnv === "development" ? crypto.randomBytes(48).toString("hex") : "");

const env = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: nodeEnv,
  DATABASE_URL: process.env.DATABASE_URL || "file:./dev.db",
  JWT_SECRET: jwtSecret,
  COOKIE_NAME: process.env.ADMIN_SESSION_COOKIE || "budhram_admin_session",
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean)
    : [
        "http://localhost:3000",
        "http://localhost:3001",
        "https://budhramtravels.com",
        "https://www.budhramtravels.com",
      ],
  FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:3000",
  PUBLIC_WEBSITE_URL: process.env.PUBLIC_WEBSITE_URL || "https://budhramtravels.com",
  WHATSAPP_ACCESS_TOKEN: process.env.WHATSAPP_ACCESS_TOKEN,
  WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID,
  WHATSAPP_ADMIN_NUMBER: process.env.WHATSAPP_ADMIN_NUMBER || "919310847853",
};

process.env.DATABASE_URL = env.DATABASE_URL;

if (
  env.NODE_ENV === "production" &&
  (!process.env.JWT_SECRET ||
    env.JWT_SECRET.length < 32 ||
    /^(replace|change|your[_ -])/i.test(env.JWT_SECRET))
) {
  throw new Error("JWT_SECRET must be set to a unique value of at least 32 characters in production.");
}

module.exports = env;
