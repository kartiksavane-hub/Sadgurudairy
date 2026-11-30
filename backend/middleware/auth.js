const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const DeliveryBoy = require('../models/DeliveryBoy');
const StaffUser = require('../models/StaffUser');

const protect = async (req, res, next) => {
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.query && req.query.token) {
    token = req.query.token;
  }

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'sadguru_dairy_secret_2026');

      if (decoded.role === 'admin') {
        req.user = await Admin.findById(decoded.id).select('-password');
        req.userRole = 'admin';
      } else if (decoded.role === 'delivery_boy') {
        req.user = await DeliveryBoy.findById(decoded.id).select('-password');
        req.userRole = 'delivery_boy';
      } else if (decoded.role === 'staff') {
        req.user = await StaffUser.findById(decoded.id).select('-password');
        req.userRole = 'staff';
      }

      if (!req.user) {
        return res.status(401).json({ success: false, message: 'User not found' });
      }

      return next();
    } catch (error) {
      console.error('Auth error:', error.message);
      return res.status(401).json({ success: false, message: 'Not authorized, token failed' });
    }
  }

  return res.status(401).json({ success: false, message: 'Not authorized, no token' });
};

const adminOnly = (req, res, next) => {
  if (req.userRole && req.userRole === 'admin') {
    next();
  } else {
    return res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
  }
};

const adminOrStaff = (req, res, next) => {
  if (req.userRole === 'admin' || req.userRole === 'staff') {
    next();
  } else {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }
};

module.exports = { protect, adminOnly, adminOrStaff };
