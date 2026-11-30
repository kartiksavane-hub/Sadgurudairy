const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const DeliveryBoy = require('../models/DeliveryBoy');
const StaffUser = require('../models/StaffUser');

const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'sadguru_dairy_secret_2026', {
    expiresIn: '30d',
  });
};

// Admin Login
exports.loginAdmin = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Please provide username and password' });
    }

    const admin = await Admin.findOne({ username });
    if (admin && (await admin.matchPassword(password))) {
      return res.json({
        success: true,
        user: {
          _id: admin._id,
          username: admin.username,
          name: admin.name,
          role: 'admin',
          dairyName: admin.dairyName,
        },
        token: generateToken(admin._id, 'admin'),
      });
    }

    return res.status(401).json({ success: false, message: 'Invalid username or password' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Delivery Boy Login
exports.loginDeliveryBoy = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Please provide username and password' });
    }

    const deliveryBoy = await DeliveryBoy.findOne({ username });
    if (deliveryBoy && (await deliveryBoy.matchPassword(password))) {
      if (deliveryBoy.status === 'inactive') {
        return res.status(403).json({ success: false, message: 'Account is deactivated. Please contact admin.' });
      }

      return res.json({
        success: true,
        user: {
          _id: deliveryBoy._id,
          username: deliveryBoy.username,
          name: deliveryBoy.name,
          mobileNumber: deliveryBoy.mobileNumber,
          role: 'delivery_boy',
          assignedArea: deliveryBoy.assignedArea,
        },
        token: generateToken(deliveryBoy._id, 'delivery_boy'),
      });
    }

    return res.status(401).json({ success: false, message: 'Invalid username or password' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Get current user profile
exports.getMe = async (req, res) => {
  try {
    res.json({
      success: true,
      user: req.user,
      role: req.userRole,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update profile
exports.updateProfile = async (req, res) => {
  try {
    if (req.userRole === 'admin') {
      const admin = await Admin.findById(req.user._id);
      if (!admin) return res.status(404).json({ success: false, message: 'Admin not found' });

      admin.name = req.body.name || admin.name;
      admin.phone = req.body.phone || admin.phone;
      admin.email = req.body.email || admin.email;
      admin.dairyName = req.body.dairyName || admin.dairyName;
      admin.upiId = req.body.upiId || admin.upiId;

      if (req.body.bankDetails) {
        admin.bankDetails = { ...admin.bankDetails, ...req.body.bankDetails };
      }

      if (req.body.password) {
        admin.password = req.body.password;
      }

      await admin.save();
      return res.json({ success: true, message: 'Profile updated successfully', user: admin });
    } else {
      const dboy = await DeliveryBoy.findById(req.user._id);
      if (!dboy) return res.status(404).json({ success: false, message: 'Delivery boy not found' });

      dboy.name = req.body.name || dboy.name;
      dboy.mobileNumber = req.body.mobileNumber || dboy.mobileNumber;
      if (req.body.password) {
        dboy.password = req.body.password;
      }

      await dboy.save();
      return res.json({ success: true, message: 'Profile updated successfully', user: dboy });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Staff Login (Vicky / Naman)
exports.loginStaff = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Please provide username and password' });
    }

    const staff = await StaffUser.findOne({ username: username.toLowerCase().trim(), isActive: true });
    if (staff && (await staff.matchPassword(password))) {
      return res.json({
        success: true,
        user: {
          _id: staff._id,
          username: staff.username,
          name: staff.name,
          role: 'staff',
          allocatedRegisters: staff.allocatedRegisters || [],
          allocatedCustomerRows: staff.allocatedCustomerRows || [],
        },
        token: generateToken(staff._id, 'staff'),
      });
    }

    return res.status(401).json({ success: false, message: 'Invalid username or password' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
