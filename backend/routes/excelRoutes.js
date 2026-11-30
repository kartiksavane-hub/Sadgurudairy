const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const {
  previewExcel,
  importExcel,
  exportExcelRegister,
} = require('../controllers/excelController');
const { protect, adminOnly } = require('../middleware/auth');

router.post('/preview', protect, adminOnly, upload.single('file'), previewExcel);
router.post('/import', protect, adminOnly, importExcel);
router.get('/export', protect, exportExcelRegister);

module.exports = router;
