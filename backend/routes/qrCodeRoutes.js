const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect, adminOnly } = require('../middleware/auth');
const qc = require('../controllers/qrCodeController');

const uploadDir = path.join(__dirname, '../uploads/qr');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const slot = req.params.slot ? req.params.slot.toLowerCase() : 'qr';
    const ext = path.extname(file.originalname);
    cb(null, `${slot}_${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.get('/', protect, qc.getQRCodes);
router.put('/:slot', protect, adminOnly, upload.single('qrImage'), qc.updateQRCode);
router.get('/:slot/image', protect, qc.getQRImage);

module.exports = router;
