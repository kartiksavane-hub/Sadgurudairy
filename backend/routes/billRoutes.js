const express = require('express');
const router = express.Router();
const {
  generateMonthlyBills,
  previewBill,
  getBills,
  getBillById,
  updateBill,
  getWhatsAppMessage,
  markWhatsAppSent,
  selectQRCode,
  getBillQRImage,
} = require('../controllers/billController');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/', protect, getBills);
router.post('/preview', protect, adminOnly, previewBill);
router.post('/generate', protect, adminOnly, generateMonthlyBills);
router.get('/:id', protect, getBillById);
router.put('/:id', protect, adminOnly, updateBill);
router.get('/:id/whatsapp-message', protect, getWhatsAppMessage);
router.post('/:id/whatsapp-sent', protect, markWhatsAppSent);
router.put('/:id/select-qr', protect, adminOnly, selectQRCode);
router.get('/:id/qr-image', protect, getBillQRImage);

module.exports = router;
