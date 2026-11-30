const express = require('express');
const router = express.Router();
const {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  recordSale,
  getSales,
  addStock,
  getStockTransactions,
  addCustomerDailyProduct,
  getCustomerDailyProducts,
  updateCustomerDailyProduct,
  deleteCustomerDailyProduct,
} = require('../controllers/productController');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/', protect, getProducts);
router.post('/', protect, adminOnly, createProduct);
router.put('/:id', protect, adminOnly, updateProduct);
router.delete('/:id', protect, adminOnly, deleteProduct);

router.post('/sale', protect, recordSale);
router.get('/sales', protect, getSales);

router.post('/stock/add', protect, adminOnly, addStock);
router.get('/stock/transactions', protect, getStockTransactions);

// Daily Customer Other Products (इतर दुग्धजन्य पदार्थ नोंद)
router.post('/daily-sale', protect, addCustomerDailyProduct);
router.get('/daily-sales', protect, getCustomerDailyProducts);
router.put('/daily-sales/:id', protect, updateCustomerDailyProduct);
router.delete('/daily-sales/:id', protect, deleteCustomerDailyProduct);

module.exports = router;
