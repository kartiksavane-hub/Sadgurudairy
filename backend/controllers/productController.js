const Product = require('../models/Product');
const ProductSale = require('../models/ProductSale');
const StockTransaction = require('../models/StockTransaction');
const Customer = require('../models/Customer');

// Get all products
exports.getProducts = async (req, res) => {
  try {
    const products = await Product.find().sort({ name: 1 });
    const formatted = products.map((p) => ({
      ...p.toObject(),
      isLowStock: p.stockQuantity <= p.minStockAlert,
    }));
    res.json({ success: true, count: products.length, products: formatted });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create product
exports.createProduct = async (req, res) => {
  try {
    const { name, marathiName, category, unit, purchasePrice, sellingPrice, stockQuantity, minStockAlert, description } = req.body;
    const newProduct = await Product.create({
      name,
      marathiName: marathiName || name,
      category,
      unit,
      purchasePrice: Number(purchasePrice) || 0,
      sellingPrice: Number(sellingPrice) || 0,
      stockQuantity: Number(stockQuantity) || 0,
      minStockAlert: Number(minStockAlert) || 5,
      description,
    });

    if (newProduct.stockQuantity > 0) {
      await StockTransaction.create({
        product: newProduct._id,
        type: 'purchase',
        quantity: newProduct.stockQuantity,
        previousStock: 0,
        newStock: newProduct.stockQuantity,
        unitCost: newProduct.purchasePrice,
        totalCost: newProduct.stockQuantity * newProduct.purchasePrice,
        notes: 'Initial opening stock',
      });
    }

    res.status(201).json({ success: true, message: 'Product created successfully', product: newProduct });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update product
exports.updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    Object.assign(product, req.body);
    const updated = await product.save();
    res.json({ success: true, message: 'Product updated successfully', product: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete product
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    await Product.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Product removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Record product sale & deduct inventory
exports.recordSale = async (req, res) => {
  try {
    const { productId, customerId, quantity, unitPrice, paymentMode, paymentStatus, notes } = req.body;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const qty = Number(quantity);
    if (qty <= 0) return res.status(400).json({ success: false, message: 'Quantity must be greater than zero' });

    let customerName = 'Walk-in Customer / काऊंटर विक्री';
    let customerDoc = null;
    if (customerId) {
      customerDoc = await Customer.findById(customerId);
      if (customerDoc) customerName = customerDoc.marathiName || customerDoc.name;
    }

    const price = unitPrice !== undefined ? Number(unitPrice) : product.sellingPrice;
    const totalAmount = qty * price;

    const previousStock = product.stockQuantity;
    product.stockQuantity = Math.max(0, product.stockQuantity - qty);
    await product.save();

    const sale = await ProductSale.create({
      product: product._id,
      productName: product.name,
      customer: customerDoc ? customerDoc._id : null,
      customerName,
      quantity: qty,
      unitPrice: price,
      totalAmount,
      paymentMode: paymentMode || 'cash',
      paymentStatus: paymentStatus || 'paid',
      notes,
    });

    // Record stock transaction
    await StockTransaction.create({
      product: product._id,
      type: 'sale',
      quantity: qty,
      previousStock,
      newStock: product.stockQuantity,
      unitCost: product.purchasePrice,
      totalCost: qty * product.purchasePrice,
      referenceId: sale._id.toString(),
      notes: `Sale to ${customerName}`,
    });

    res.status(201).json({
      success: true,
      message: 'Product sale recorded and stock updated successfully',
      sale,
      remainingStock: product.stockQuantity,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get sales history
exports.getSales = async (req, res) => {
  try {
    const sales = await ProductSale.find()
      .populate('product', 'name unit')
      .populate('customer', 'name customerId whatsappNumber')
      .sort({ saleDate: -1 });

    const totalRevenue = sales.reduce((sum, s) => sum + (s.totalAmount || 0), 0);

    res.json({
      success: true,
      count: sales.length,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      sales,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Add stock (purchase / restocking)
exports.addStock = async (req, res) => {
  try {
    const { productId, quantity, unitCost, notes } = req.body;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const qty = Number(quantity);
    if (qty <= 0) return res.status(400).json({ success: false, message: 'Quantity must be greater than zero' });

    const previousStock = product.stockQuantity;
    product.stockQuantity += qty;
    if (unitCost !== undefined && Number(unitCost) > 0) {
      product.purchasePrice = Number(unitCost);
    }
    await product.save();

    const transaction = await StockTransaction.create({
      product: product._id,
      type: 'purchase',
      quantity: qty,
      previousStock,
      newStock: product.stockQuantity,
      unitCost: Number(unitCost) || product.purchasePrice,
      totalCost: qty * (Number(unitCost) || product.purchasePrice),
      notes: notes || 'Stock replenishment',
    });

    res.json({
      success: true,
      message: 'Stock updated successfully',
      product,
      transaction,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get stock transaction history
exports.getStockTransactions = async (req, res) => {
  try {
    const { productId } = req.query;
    const filter = productId ? { product: productId } : {};
    const transactions = await StockTransaction.find(filter)
      .populate('product', 'name unit')
      .sort({ date: -1 });

    res.json({ success: true, count: transactions.length, transactions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// --- Daily Customer Product Sales (इतर दुग्धजन्य पदार्थ नोंद) ---

// Helper: check if staff user is authorized for customer
const isStaffAuthorizedForCustomer = (user, role, customer) => {
  if (role === 'admin') return true;
  if (!customer) return false;
  if (customer.assignedStaff && customer.assignedStaff.toString() === user._id.toString()) return true;
  const staffSheets = user.allocatedRegisters || [];
  const custSheets = customer.assignedSheets || [];
  return custSheets.some((s) => staffSheets.includes(s));
};

// 1. Add other product to daily customer for monthly billing
exports.addCustomerDailyProduct = async (req, res) => {
  try {
    const { customerId, productId, quantity, unit, unitPrice, totalAmount, deliveryDate, notes } = req.body;

    if (!customerId) return res.status(400).json({ success: false, message: 'कृपया ग्राहक निवडा (Customer required)' });
    if (!productId) return res.status(400).json({ success: false, message: 'कृपया उत्पादन निवडा (Product required)' });

    const qty = parseFloat(quantity);
    if (!qty || qty <= 0) return res.status(400).json({ success: false, message: 'कृपया योग्य प्रमाण प्रविष्ट करा (Valid quantity required)' });

    const customer = await Customer.findById(customerId);
    if (!customer) return res.status(404).json({ success: false, message: 'ग्राहक सापडला नाही (Customer not found)' });

    if (!isStaffAuthorizedForCustomer(req.user, req.userRole, customer)) {
      return res.status(403).json({ success: false, message: 'तुम्हाला या ग्राहकासाठी उत्पादन जोडण्याची परवानगी नाही.' });
    }

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ success: false, message: 'उत्पादन सापडले नाही (Product not found)' });

    const price = unitPrice !== undefined ? Number(unitPrice) : (product.sellingPrice || 0);
    const calculatedAmount = totalAmount !== undefined ? Number(totalAmount) : Number((qty * price).toFixed(2));
    const saleDate = deliveryDate ? new Date(deliveryDate) : new Date();

    const sale = await ProductSale.create({
      product: product._id,
      productName: product.marathiName || product.name,
      customer: customer._id,
      customerId: customer.customerId,
      customerName: customer.marathiName || customer.name,
      quantity: qty,
      unit: unit || product.unit || 'नग',
      unitPrice: price,
      totalAmount: calculatedAmount,
      saleDate,
      paymentMode: 'bill',
      paymentStatus: 'added_to_bill',
      notes: notes || '',
      addedBy: req.user._id,
      addedByRole: req.userRole,
    });

    res.status(201).json({
      success: true,
      message: `ग्राहक '${customer.marathiName || customer.name}' साठी '${product.marathiName || product.name}' (${qty} ${unit || product.unit || 'नग'}) बिलामध्ये जोडले!`,
      sale,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 2. Get daily product sales for customers (filterable by customerId, year, month, date)
exports.getCustomerDailyProducts = async (req, res) => {
  try {
    const { customerId, year, month, date } = req.query;
    const filter = {
      $or: [{ paymentMode: 'bill' }, { paymentStatus: 'added_to_bill' }],
    };

    if (customerId) filter.customer = customerId;

    if (year && month) {
      const y = parseInt(year, 10);
      const m = parseInt(month, 10);
      filter.saleDate = {
        $gte: new Date(y, m - 1, 1),
        $lte: new Date(y, m, 0, 23, 59, 59),
      };
    } else if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      filter.saleDate = { $gte: startOfDay, $lte: endOfDay };
    }

    if (req.userRole === 'staff') {
      const staffCustomers = await Customer.find({
        $or: [
          { assignedStaff: req.user._id },
          { assignedSheets: { $in: req.user.allocatedRegisters || [] } },
        ],
      }).select('_id');
      const staffCustIds = staffCustomers.map((c) => c._id);
      filter.customer = { $in: staffCustIds };
    }

    const sales = await ProductSale.find(filter)
      .populate('product', 'name marathiName unit sellingPrice')
      .populate('customer', 'name marathiName customerId whatsappNumber')
      .sort({ saleDate: -1, createdAt: -1 });

    const totalAmount = sales.reduce((sum, s) => sum + (s.totalAmount || 0), 0);

    res.json({
      success: true,
      count: sales.length,
      totalAmount: Number(totalAmount.toFixed(2)),
      sales,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Update a daily product sale entry (before billing is finalized)
exports.updateCustomerDailyProduct = async (req, res) => {
  try {
    const sale = await ProductSale.findById(req.params.id);
    if (!sale) return res.status(404).json({ success: false, message: 'उत्पादन नोंद सापडली नाही' });

    const customer = await Customer.findById(sale.customer);
    if (!isStaffAuthorizedForCustomer(req.user, req.userRole, customer)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (req.body.quantity !== undefined) sale.quantity = parseFloat(req.body.quantity);
    if (req.body.unit !== undefined) sale.unit = req.body.unit;
    if (req.body.unitPrice !== undefined) sale.unitPrice = parseFloat(req.body.unitPrice);
    if (req.body.totalAmount !== undefined) sale.totalAmount = parseFloat(req.body.totalAmount);
    else if (req.body.quantity !== undefined || req.body.unitPrice !== undefined) {
      sale.totalAmount = Number((sale.quantity * sale.unitPrice).toFixed(2));
    }
    if (req.body.deliveryDate) sale.saleDate = new Date(req.body.deliveryDate);
    if (req.body.notes !== undefined) sale.notes = req.body.notes;

    await sale.save();
    res.json({ success: true, message: 'उत्पादन नोंद अद्ययावत केली!', sale });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 4. Delete a daily product sale entry (before billing is finalized)
exports.deleteCustomerDailyProduct = async (req, res) => {
  try {
    const sale = await ProductSale.findById(req.params.id);
    if (!sale) return res.status(404).json({ success: false, message: 'उत्पादन नोंद सापडली नाही' });

    const customer = await Customer.findById(sale.customer);
    if (!isStaffAuthorizedForCustomer(req.user, req.userRole, customer)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    await ProductSale.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'उत्पादन नोंद यशस्वीरीत्या हटवली!' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
