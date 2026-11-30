const express = require('express');
const router = express.Router();
const {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerLedger,
} = require('../controllers/customerController');
const { protect, adminOrStaff } = require('../middleware/auth');

router.get('/', protect, adminOrStaff, getCustomers);
router.get('/:id', protect, adminOrStaff, getCustomerById);
router.get('/:id/ledger', protect, adminOrStaff, getCustomerLedger);
router.post('/', protect, adminOrStaff, createCustomer);
router.put('/:id', protect, adminOrStaff, updateCustomer);
router.delete('/:id', protect, adminOrStaff, deleteCustomer);

module.exports = router;
