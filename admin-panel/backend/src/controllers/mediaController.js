const prisma = require("../config/db");

function parseImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value.trim());
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

// GET /api/media
async function getMedia(req, res, next) {
  try {
    const category = req.query.category;
    const where = {};
    if (category && category !== "ALL") {
      where.category = category;
    }

    const media = await prisma.mediaItem.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({ success: true, media });
  } catch (error) {
    next(error);
  }
}

// GET /api/public/media
async function getPublicMedia(req, res, next) {
  try {
    const category =
      typeof req.query.category === "string" && req.query.category.trim()
        ? req.query.category.trim()
        : null;

    const media = await prisma.mediaItem.findMany({
      where: {
        isFeatured: true,
        ...(category && category !== "ALL" ? { category } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        category: true,
        url: true,
        alt: true,
      },
    });

    return res.status(200).json({ success: true, media });
  } catch (error) {
    next(error);
  }
}

// POST /api/media
async function createMedia(req, res, next) {
  try {
    const { title, category, url, alt, size, isFeatured } = req.body;

    if (typeof title !== "string" || !title.trim() || title.trim().length > 120) {
      return res.status(400).json({ error: "Title is required and must be 120 characters or fewer" });
    }
    if (typeof url !== "string" || !url.trim()) {
      return res.status(400).json({ error: "Image URL is required" });
    }

    const safeUrl = parseImageUrl(url);
    if (!safeUrl) {
      return res.status(400).json({ error: "Image URL must be an absolute HTTP or HTTPS URL without credentials" });
    }
    if (alt !== undefined && (typeof alt !== "string" || alt.length > 240)) {
      return res.status(400).json({ error: "Alt text must be 240 characters or fewer" });
    }
    if (category !== undefined && (typeof category !== "string" || category.length > 40)) {
      return res.status(400).json({ error: "Category must be 40 characters or fewer" });
    }
    if (size !== undefined && (typeof size !== "string" || size.length > 40)) {
      return res.status(400).json({ error: "Size metadata must be text no longer than 40 characters" });
    }
    const item = await prisma.mediaItem.create({
      data: {
        title: title.trim(),
        category: category && category.trim() ? category.trim() : "EXTERIOR",
        url: safeUrl,
        alt: alt && alt.trim() ? alt.trim() : title.trim(),
        size: typeof size === "string" && size.trim() ? size.trim() : null,
        isFeatured: Boolean(isFeatured),
      },
    });

    return res.status(201).json({ success: true, item });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/media/:id
async function updateMedia(req, res, next) {
  try {
    const { title, category, url, alt, size, isFeatured } = req.body;
    const data = {};

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim() || title.trim().length > 120) {
        return res.status(400).json({ error: "Title must be non-empty text no longer than 120 characters" });
      }
      data.title = title.trim();
    }
    if (category !== undefined) {
      if (category !== null && (typeof category !== "string" || category.length > 40)) {
        return res.status(400).json({ error: "Category must be text no longer than 40 characters" });
      }
      data.category = category === null ? null : category.trim();
    }
    if (url !== undefined) {
      const safeUrl = parseImageUrl(url);
      if (!safeUrl) {
        return res.status(400).json({ error: "Image URL must be an absolute HTTP or HTTPS URL without credentials" });
      }
      data.url = safeUrl;
    }
    if (alt !== undefined) {
      if (alt !== null && (typeof alt !== "string" || alt.length > 240)) {
        return res.status(400).json({ error: "Alt text must be 240 characters or fewer" });
      }
      data.alt = alt === null ? null : alt.trim();
    }
    if (size !== undefined) {
      if (size !== null && (typeof size !== "string" || size.length > 40)) {
        return res.status(400).json({ error: "Size metadata must be text no longer than 40 characters" });
      }
      data.size = size === null ? null : size.trim();
    }
    if (isFeatured !== undefined) {
      if (typeof isFeatured !== "boolean") {
        return res.status(400).json({ error: "isFeatured must be a boolean" });
      }
      data.isFeatured = isFeatured;
    }

    const item = await prisma.mediaItem.update({
      where: { id: req.params.id },
      data,
    });

    return res.status(200).json({ success: true, item });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/media/:id
async function deleteMedia(req, res, next) {
  try {
    await prisma.mediaItem.delete({
      where: { id: req.params.id },
    });
    return res.status(200).json({ success: true, message: "Media deleted successfully" });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getMedia,
  getPublicMedia,
  createMedia,
  updateMedia,
  deleteMedia,
};
