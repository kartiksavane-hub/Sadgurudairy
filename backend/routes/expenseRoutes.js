const express = require('express');
const router = express.Router();
const {
  getExpenses,
  createExpense,
  deleteExpense,
  getExpenseSummary,
} = require('../controllers/expenseController');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/', protect, getExpenses);
router.post('/', protect, adminOnly, createExpense);
router.delete('/:id', protect, adminOnly, deleteExpense);
router.get('/summary', protect, getExpenseSummary);

module.exports = router;
