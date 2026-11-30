const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getMonthlyMilkReport,
  getProfitLossReport,
} = require('../controllers/reportController');
const { protect } = require('../middleware/auth');

router.get('/dashboard', protect, getDashboardStats);
router.get('/monthly-milk', protect, getMonthlyMilkReport);
router.get('/profit-loss', protect, getProfitLossReport);

module.exports = router;
