const express = require('express');
const router = express.Router();
const {
  getDailyEntries,
  saveDailyEntries,
  getMonthlyRegister,
  updateRegisterCell,
} = require('../controllers/milkEntryController');
const {
  addExtraMilk,
  getExtraMilkEntries,
  updateExtraMilk,
  deleteExtraMilk,
} = require('../controllers/extraMilkController');
const { protect } = require('../middleware/auth');

router.get('/daily', protect, getDailyEntries);
router.post('/daily-batch', protect, saveDailyEntries);
router.get('/monthly-register', protect, getMonthlyRegister);
router.put('/register-cell', protect, updateRegisterCell);

// Extra / Occasional Milk Routes (date-wise extra milk for existing customers)
router.post('/extra', protect, addExtraMilk);
router.get('/extra', protect, getExtraMilkEntries);
router.put('/extra/:id', protect, updateExtraMilk);
router.delete('/extra/:id', protect, deleteExtraMilk);

module.exports = router;
