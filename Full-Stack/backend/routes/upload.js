const express = require('express');
const multer = require('multer');
const cloudinary = require('../cloudinary');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed'));
    }
    cb(null, true);
  }
});

const ALLOWED_FOLDERS = {
  products: 'unimart/products',
  qr: 'unimart/qr',
  profiles: 'unimart/profiles'
};

function uploadBufferToCloudinary(buffer, folder) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (err, result) => {
        if (err) return reject(err);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

router.post('/', requireAuth, (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Invalid image upload' });
    }
    next();
  });
}, async (req, res) => {
  try {
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      return res.status(500).json({ error: 'Cloudinary is not configured on the server' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Please select an image file' });
    }

    const requested = String(req.body?.folder || 'products').trim().toLowerCase();
    const isAdmin = req.user.role === 'admin';
    const folderKey = isAdmin && ALLOWED_FOLDERS[requested] ? requested : 'profiles';
    if (!isAdmin && requested !== 'profiles') {
      return res.status(403).json({ error: 'Administrator access required for this upload folder' });
    }

    const result = await uploadBufferToCloudinary(req.file.buffer, ALLOWED_FOLDERS[folderKey]);
    res.json({
      url: result.secure_url,
      publicId: result.public_id
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to upload image to Cloudinary' });
  }
});

module.exports = router;
