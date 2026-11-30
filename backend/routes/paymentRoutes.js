const express = require('express');
const router = express.Router();
const {
  getPayments,
  recordPayment,
  deletePayment,
  getCollectionSummary,
} = require('../controllers/paymentController');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/', protect, getPayments);
router.post('/', protect, recordPayment);
router.delete('/:id', protect, adminOnly, deletePayment);
router.get('/summary', protect, getCollectionSummary);

module.exports = router;
