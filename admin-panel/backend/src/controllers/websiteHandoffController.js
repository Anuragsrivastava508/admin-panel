const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

const uploadsDirectory = path.resolve(__dirname, "../../uploads/website-handoff");
const maxStoredBytes = 250 * 1024 * 1024;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getArchivePaths(id) {
  return {
    archive: path.join(uploadsDirectory, `${id}.zip`),
    metadata: path.join(uploadsDirectory, `${id}.json`),
  };
}

async function listUploads(req, res, next) {
  try {
    let entries;
    try {
      entries = await fs.readdir(uploadsDirectory);
    } catch (error) {
      if (error.code === "ENOENT") {
        return res.status(200).json({ success: true, uploads: [] });
      }
      throw error;
    }

    const uploads = await Promise.all(
      entries
        .filter((entry) => entry.endsWith(".json") && uuidPattern.test(entry.slice(0, -5)))
        .map(async (entry) => {
          const metadata = JSON.parse(await fs.readFile(path.join(uploadsDirectory, entry), "utf8"));
          return {
            id: metadata.id,
            fileName: metadata.fileName,
            size: metadata.size,
            uploadedAt: metadata.uploadedAt,
          };
        })
    );

    uploads.sort((left, right) => right.uploadedAt.localeCompare(left.uploadedAt));
    return res.status(200).json({ success: true, uploads });
  } catch (error) {
    next(error);
  }
}

async function uploadArchive(req, res, next) {
  try {
    const fileName = String(req.query.filename || "").replace(/\\/g, "/").split("/").pop().trim();
    if (!fileName || fileName.length > 255 || !fileName.toLowerCase().endsWith(".zip")) {
      return res.status(400).json({ success: false, error: "Choose a ZIP archive with a valid file name." });
    }

    if (!Buffer.isBuffer(req.body) || req.body.length < 4) {
      return res.status(400).json({ success: false, error: "The uploaded ZIP archive is empty or invalid." });
    }

    const signature = req.body.subarray(0, 4).toString("hex");
    if (!["504b0304", "504b0506", "504b0708"].includes(signature)) {
      return res.status(400).json({ success: false, error: "The uploaded file is not a valid ZIP archive." });
    }

    await fs.mkdir(uploadsDirectory, { recursive: true });
    const entries = await fs.readdir(uploadsDirectory);
    let storedBytes = 0;
    for (const entry of entries.filter((name) => name.endsWith(".json"))) {
      const metadata = JSON.parse(await fs.readFile(path.join(uploadsDirectory, entry), "utf8"));
      storedBytes += Number(metadata.size) || 0;
    }
    if (storedBytes + req.body.length > maxStoredBytes) {
      return res.status(413).json({
        success: false,
        error: "The website source folder is full. Remove an older upload before adding another.",
      });
    }

    const id = crypto.randomUUID();
    const paths = getArchivePaths(id);
    const metadata = {
      id,
      fileName,
      size: req.body.length,
      uploadedAt: new Date().toISOString(),
    };

    await fs.writeFile(paths.archive, req.body, { flag: "wx" });
    try {
      await fs.writeFile(paths.metadata, JSON.stringify(metadata), { flag: "wx" });
    } catch (error) {
      await fs.unlink(paths.archive);
      throw error;
    }

    return res.status(201).json({ success: true, upload: metadata });
  } catch (error) {
    next(error);
  }
}

async function deleteUpload(req, res, next) {
  try {
    const { id } = req.params;
    if (!uuidPattern.test(id)) {
      return res.status(400).json({ success: false, error: "Invalid upload identifier." });
    }

    const paths = getArchivePaths(id);
    try {
      await fs.access(paths.metadata);
      await Promise.all([fs.unlink(paths.archive), fs.unlink(paths.metadata)]);
    } catch (error) {
      if (error.code === "ENOENT") {
        return res.status(404).json({ success: false, error: "Website source upload was not found." });
      }
      throw error;
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listUploads,
  uploadArchive,
  deleteUpload,
};
