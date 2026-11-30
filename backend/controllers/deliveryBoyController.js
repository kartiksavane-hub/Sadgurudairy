const DeliveryBoy = require('../models/DeliveryBoy');
const Customer = require('../models/Customer');
const MilkEntry = require('../models/MilkEntry');

// Get all delivery boys
exports.getDeliveryBoys = async (req, res) => {
  try {
    const deliveryBoys = await DeliveryBoy.find().select('-password').sort({ name: 1 });
    
    // Attach customer count to each delivery boy
    const result = await Promise.all(
      deliveryBoys.map(async (dboy) => {
        const count = await Customer.countDocuments({ assignedDeliveryBoy: dboy._id });
        return {
          ...dboy.toObject(),
          customerCount: count,
        };
      })
    );

    res.json({ success: true, count: result.length, deliveryBoys: result });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create new delivery boy
exports.createDeliveryBoy = async (req, res) => {
  try {
    const { username, password, name, mobileNumber, assignedArea, assignedCustomers } = req.body;

    const existing = await DeliveryBoy.findOne({ username });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Username is already taken' });
    }

    const newBoy = await DeliveryBoy.create({
      username,
      password,
      name,
      mobileNumber,
      assignedArea: assignedArea || 'General Area',
      assignedCustomers: assignedCustomers || [],
    });

    // If assignedCustomers provided, update customer documents
    if (assignedCustomers && assignedCustomers.length > 0) {
      await Customer.updateMany(
        { _id: { $in: assignedCustomers } },
        { assignedDeliveryBoy: newBoy._id }
      );
    }

    res.status(201).json({
      success: true,
      message: 'Delivery boy created successfully',
      deliveryBoy: {
        _id: newBoy._id,
        username: newBoy.username,
        name: newBoy.name,
        mobileNumber: newBoy.mobileNumber,
        assignedArea: newBoy.assignedArea,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update delivery boy
exports.updateDeliveryBoy = async (req, res) => {
  try {
    const boy = await DeliveryBoy.findById(req.params.id);
    if (!boy) {
      return res.status(404).json({ success: false, message: 'Delivery boy not found' });
    }

    if (req.body.username && req.body.username !== boy.username) {
      const existing = await DeliveryBoy.findOne({ username: req.body.username });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Username is already taken' });
      }
      boy.username = req.body.username;
    }

    boy.name = req.body.name || boy.name;
    boy.mobileNumber = req.body.mobileNumber || boy.mobileNumber;
    boy.assignedArea = req.body.assignedArea || boy.assignedArea;
    if (req.body.status) boy.status = req.body.status;
    if (req.body.password) boy.password = req.body.password;

    await boy.save();

    res.json({
      success: true,
      message: 'Delivery boy updated successfully',
      deliveryBoy: {
        _id: boy._id,
        username: boy.username,
        name: boy.name,
        mobileNumber: boy.mobileNumber,
        assignedArea: boy.assignedArea,
        status: boy.status,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete delivery boy
exports.deleteDeliveryBoy = async (req, res) => {
  try {
    const boy = await DeliveryBoy.findById(req.params.id);
    if (!boy) {
      return res.status(404).json({ success: false, message: 'Delivery boy not found' });
    }

    // Unassign customers
    await Customer.updateMany(
      { assignedDeliveryBoy: boy._id },
      { $unset: { assignedDeliveryBoy: '' } }
    );

    await DeliveryBoy.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Delivery boy deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get assigned customers for logged-in delivery boy (or specific boy if admin)
exports.getMyAssignedCustomers = async (req, res) => {
  try {
    let boyId = req.user._id;
    if (req.userRole === 'admin' && req.query.deliveryBoyId) {
      boyId = req.query.deliveryBoyId;
    }

    // Find all customers assigned to this boy (or all active customers if none assigned)
    let customers = await Customer.find({
      assignedDeliveryBoy: boyId,
      status: 'active',
    }).sort({ customerId: 1 });

    if (customers.length === 0) {
      // If delivery boy has no specific customers assigned, provide active customers list
      customers = await Customer.find({ status: 'active' }).sort({ customerId: 1 });
    }

    // Check today's entries for these customers
    const today = new Date();
    const session = req.query.session || 'morning';
    const day = today.getDate();
    const month = today.getMonth() + 1;
    const year = today.getFullYear();

    const todayEntries = await MilkEntry.find({
      customer: { $in: customers.map((c) => c._id) },
      year,
      month,
      day,
      session,
    });

    const entryMap = {};
    todayEntries.forEach((e) => {
      entryMap[e.customer.toString()] = e;
    });

    const customersWithStatus = customers.map((c) => {
      const entry = entryMap[c._id.toString()];
      const defaultQty = session === 'morning' ? c.morningQuantity : c.eveningQuantity;
      return {
        _id: c._id,
        customerId: c.customerId,
        name: c.name,
        marathiName: c.marathiName,
        milkType: c.milkType,
        milkRate: c.milkRate,
        address: c.address,
        whatsappNumber: c.whatsappNumber,
        defaultQuantity: defaultQty || 1.0,
        deliveredQuantity: entry ? entry.quantity : defaultQty || 1.0,
        status: entry ? entry.status : 'pending',
        entryId: entry ? entry._id : null,
      };
    });

    res.json({
      success: true,
      count: customersWithStatus.length,
      customers: customersWithStatus,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
