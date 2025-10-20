const express = require('express');
const multer = require('multer');
const { GridFSBucket } = require('mongodb');
const connectDB = require('./connectDB/connect.js');
const verifyAssetToken = require('./middleware/verifyAssetToken.js');

const assetRouter = express.Router();

let db;
let bucket;

const musicDisplayNames = {
  "Kookie-LandofKookie(MainThemeSong)": "Land of Kookie (Main Theme Song)",
  "Kookie-GotKookie(Dance)": "Got Kookie (Dance)",
  "Kookie-Kookie(EDMPop)": "Kookie (EDM Pop)",
  "Kookie-SkyHighKookieBlunts(Rap)": "Sky High Kookie Blunts (RAP)"
};

// Initialize MongoDB connection & GridFSBucket
(async () => {
  try {
    const connection = await connectDB();
    db = connection.db;

    if (!db) throw new Error("Database connection failed!");

    console.log("GridFS initialized successfully");
    console.log("MongoDB connected successfully");

    bucket = new GridFSBucket(db, { bucketName: 'uploads' });
  } catch (error) {
    console.error("GridFS Initialization Error:", error.message);
    process.exit(1);
  }
})();

 // Use Multer memory storage for handling file uploads
 const upload = multer({ storage: multer.memoryStorage() });

//Upload multiple files
assetRouter.post('/upload/:folder', upload.any(), async (req, res) => {
  const folder = req.params.folder;
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No files provided' });
  }

  try {
    const uploadedFiles = [];

    for (const file of req.files) {
      // Use the fieldname from Postman (like logo.png) instead of originalname
      const originalFieldName = file.fieldname;
      const filename = `${folder}/${originalFieldName}`;

      const bucket = new GridFSBucket(db, { bucketName: folder });

      const uploadStream = bucket.openUploadStream(originalFieldName, {
        contentType: file.mimetype,
      });

      uploadStream.end(file.buffer);

      uploadedFiles.push({
        filename: originalFieldName,
        contentType: file.mimetype,
        folder,
        displayName: musicDisplayNames[file.filename] || file.filename
      });
    }

    res.json({ message: 'Files uploaded successfully', files: uploadedFiles });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'File upload failed' });
  }
});


// Get all uploaded files metadata
assetRouter.get('/files/:folder', async (req, res) => {
  const folderName = req.params.folder;

  try {
    const files = await db.collection(`${folderName}.files`).find().toArray();
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get a single file's metadata
assetRouter.get('/file/:folder/:filename', async (req, res) => {
  const { folder, filename } = req.params;

  try {
    const file = await db.collection(`${folder}.files`).findOne({ filename });
    if (!file) return res.status(404).json({ error: 'File not found' });

    res.json(file);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Stream file for viewing
// assetRouter.get('/file/view/:folder/:filename', async (req, res) => {
//   const { folder, filename } = req.params;

//   try {
//     const file = await db.collection(`${folder}.files`).findOne({ filename });
//     if (!file) return res.status(404).json({ error: 'File not found' });

//     const bucket = new GridFSBucket(db, { bucketName: folder });
//     res.set('Content-Type', file.contentType);

//     const stream = bucket.openDownloadStreamByName(filename);
//     stream.pipe(res);
//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// });

assetRouter.get('/file/view/:folder/:filename', async (req, res) => {
  const { folder, filename } = req.params;

  try {
    const file = await db.collection(`${folder}.files`).findOne({ filename });
    if (!file) return res.status(404).json({ error: 'File not found' });

    const bucket = new GridFSBucket(db, { bucketName: folder });
    const range = req.headers.range;
    const fileSize = file.length;

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = (end - start) + 1;

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': file.contentType,
      });

      const downloadStream = bucket.openDownloadStream(file._id, {
        start: start,
        end: end + 1, // GridFS end is exclusive
      });

      downloadStream.pipe(res).on('error', (err) => {
        console.error('Stream error:', err);
        res.sendStatus(500);
      });

    } else {
      // No range header, stream whole file
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': file.contentType,
        'Accept-Ranges': 'bytes',
      });

      bucket.openDownloadStream(file._id).pipe(res).on('error', (err) => {
        console.error('Stream error:', err);
        res.sendStatus(500);
      });
    }
  } catch (err) {
    console.error('View error:', err);
    res.status(500).json({ error: err.message });
  }
});


//  Delete a file by filename
assetRouter.delete('/file/:folder/:filename', async (req, res) => {
  const { folder, filename } = req.params;

  try {
    const file = await db.collection(`${folder}.files`).findOne({ filename });
    if (!file) return res.status(404).json({ error: 'File not found' });

    await db.collection(`${folder}.files`).deleteOne({ _id: file._id });
    await db.collection(`${folder}.chunks`).deleteMany({ files_id: file._id });

    res.json({ message: 'File deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


module.exports = assetRouter;
