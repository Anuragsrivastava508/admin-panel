const prisma = require("../config/db");
const publicContentKeys = new Set(["homepage_config", "contact_info", "seo_config"]);

// GET /api/content
async function getContent(req, res, next) {
  try {
    const key = req.query.key || "homepage_config";

    const content = await prisma.websiteContent.findUnique({
      where: { key },
    });

    if (!content) {
      return res.status(200).json({ success: true, data: null });
    }

    try {
      const parsed = JSON.parse(content.data);
      return res.status(200).json({
        success: true,
        key: content.key,
        data: parsed,
        lastPublishedAt: content.lastPublishedAt,
        publishedBy: content.publishedBy,
      });
    } catch {
      return res.status(200).json({
        success: true,
        key: content.key,
        data: content.data,
      });
    }
  } catch (error) {
    next(error);
  }
}

// GET /api/public/content
async function getPublicContent(req, res, next) {
  try {
    const key = typeof req.query.key === "string" ? req.query.key : "homepage_config";
    if (!publicContentKeys.has(key)) {
      return res.status(404).json({ success: false, error: "Published content not found" });
    }

    const content = await prisma.websiteContent.findFirst({
      where: {
        key,
        lastPublishedAt: { not: null },
      },
      select: {
        key: true,
        data: true,
        lastPublishedAt: true,
      },
    });

    if (!content) {
      return res.status(200).json({ success: true, key, data: null });
    }

    let data;
    try {
      data = JSON.parse(content.data);
    } catch {
      data = content.data;
    }

    return res.status(200).json({
      success: true,
      key: content.key,
      data,
      lastPublishedAt: content.lastPublishedAt,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/content
async function saveContent(req, res, next) {
  try {
    const { key, data } = req.body;

    if (typeof key !== "string" || !key.trim() || data === undefined) {
      return res.status(400).json({ error: "Key and data are required" });
    }

    const dataString = typeof data === "string" ? data : JSON.stringify(data);
    const updated = await prisma.websiteContent.upsert({
      where: { key: key.trim() },
      update: {
        data: dataString,
        lastPublishedAt: null,
        publishedBy: null,
      },
      create: {
        key: key.trim(),
        data: dataString,
        lastPublishedAt: null,
        publishedBy: null,
      },
    });

    return res.status(200).json({
      success: true,
      content: {
        key: updated.key,
        lastPublishedAt: updated.lastPublishedAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/content/sync
function syncContent(req, res) {
  return res.status(503).json({
    success: false,
    error:
      "Public website publishing is not connected. CMS changes are saved in the admin database, but were not published.",
  });
}

module.exports = {
  getContent,
  getPublicContent,
  saveContent,
  syncContent,
};
