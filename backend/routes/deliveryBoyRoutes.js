const express = require('express');
const router = express.Router();
const {
  getDeliveryBoys,
  createDeliveryBoy,
  updateDeliveryBoy,
  deleteDeliveryBoy,
  getMyAssignedCustomers,
} = require('../controllers/deliveryBoyController');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/my-customers', protect, getMyAssignedCustomers);
router.get('/', protect, adminOnly, getDeliveryBoys);
router.post('/', protect, adminOnly, createDeliveryBoy);
router.put('/:id', protect, adminOnly, updateDeliveryBoy);
router.delete('/:id', protect, adminOnly, deleteDeliveryBoy);

module.exports = router;
