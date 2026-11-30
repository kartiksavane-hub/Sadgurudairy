const StaffUser = require('../models/StaffUser');
const Customer = require('../models/Customer');

// Get all staff/members
exports.getAllStaff = async (req, res) => {
  try {
    const staff = await StaffUser.find().select('-password').sort({ name: 1 });
    res.json({ success: true, count: staff.length, staff });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create a new member account (Admin only)
exports.createStaff = async (req, res) => {
  try {
    const { username, password, confirmPassword, name, phone, allocatedRegisters } = req.body;
    if (!username || !password || !name) {
      return res.status(400).json({ success: false, message: 'नाव, युझरनेम आणि पासवर्ड आवश्यक आहेत' });
    }

    if (confirmPassword && password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'पासवर्ड आणि कन्फर्म पासवर्ड जुळत नाहीत' });
    }

    const cleanUsername = username.toLowerCase().trim();
    const existing = await StaffUser.findOne({ username: cleanUsername });
    if (existing) {
      return res.status(400).json({ success: false, message: 'हे युझरनेम आधीपासून वापरात आहे (Username already exists)' });
    }

    const staff = await StaffUser.create({
      username: cleanUsername,
      password,
      name: name.trim(),
      phone: phone || '',
      allocatedRegisters: allocatedRegisters || [],
      isActive: true,
    });

    res.status(201).json({
      success: true,
      message: 'नवीन कर्मचारी खाते यशस्वीरीत्या तयार केले (Member created successfully)',
      staff: {
        _id: staff._id,
        username: staff.username,
        name: staff.name,
        phone: staff.phone,
        role: staff.role,
        allocatedRegisters: staff.allocatedRegisters,
        isActive: staff.isActive,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update member details (name, phone, isActive, allocatedRegisters)
exports.updateAllocation = async (req, res) => {
  try {
    const { userId } = req.params;
    const { name, phone, allocatedRegisters, allocatedCustomerRows, isActive } = req.body;

    const staff = await StaffUser.findById(userId);
    if (!staff) return res.status(404).json({ success: false, message: 'कर्मचारी खाते सापडले नाही' });

    if (name !== undefined) staff.name = name.trim();
    if (phone !== undefined) staff.phone = phone.trim();
    if (allocatedRegisters !== undefined) staff.allocatedRegisters = allocatedRegisters;
    if (allocatedCustomerRows !== undefined) staff.allocatedCustomerRows = allocatedCustomerRows;
    if (isActive !== undefined) staff.isActive = isActive;

    await staff.save();

    res.json({
      success: true,
      message: 'कर्मचारी माहिती अद्यतनित झाली (Member updated successfully)',
      staff: {
        _id: staff._id,
        username: staff.username,
        name: staff.name,
        phone: staff.phone,
        role: staff.role,
        allocatedRegisters: staff.allocatedRegisters,
        isActive: staff.isActive,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Reset member password (Admin only)
exports.resetStaffPassword = async (req, res) => {
  try {
    const { userId } = req.params;
    const { password, confirmPassword } = req.body;

    if (!password) {
      return res.status(400).json({ success: false, message: 'नवीन पासवर्ड आवश्यक आहे' });
    }

    if (confirmPassword && password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'पासवर्ड जुळत नाहीत' });
    }

    const staff = await StaffUser.findById(userId);
    if (!staff) return res.status(404).json({ success: false, message: 'कर्मचारी खाते सापडले नाही' });

    staff.password = password; // Trigger bcrypt hash in pre-save hook
    await staff.save();

    res.json({
      success: true,
      message: `${staff.name} चा पासवर्ड यशस्वीरीत्या बदलला (Password reset successfully)`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete member account (Admin only)
exports.deleteStaff = async (req, res) => {
  try {
    const { userId } = req.params;
    const staff = await StaffUser.findById(userId);
    if (!staff) return res.status(404).json({ success: false, message: 'कर्मचारी खाते सापडले नाही' });

    // Unassign customers from this staff member
    await Customer.updateMany({ assignedStaff: staff._id }, { $set: { assignedStaff: null } });

    await StaffUser.findByIdAndDelete(userId);

    res.json({
      success: true,
      message: `${staff.name} चे खाते हटवण्यात आले (Member account deleted)`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Assign customers to staff user
exports.assignCustomersToStaff = async (req, res) => {
  try {
    const { userId } = req.params;
    const { customerIds } = req.body;

    const staff = await StaffUser.findById(userId);
    if (!staff) return res.status(404).json({ success: false, message: 'कर्मचारी खाते सापडले नाही' });

    if (Array.isArray(customerIds)) {
      await Customer.updateMany(
        { _id: { $in: customerIds } },
        { $set: { assignedStaff: staff._id } }
      );
    }

    res.json({ success: true, message: 'ग्राहक यशस्वीरीत्या वाटप करण्यात आले' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
