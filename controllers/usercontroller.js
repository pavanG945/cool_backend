const User = require('../models/user');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');

// Helper: create mail transport (uses ENV if available, falls back to console)
function getMailTransport() {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }

  // Fallback: log emails to console instead of sending
  return {
    sendMail: async (options) => {
      console.log('📧 Password reset email (mock):', {
        to: options.to,
        subject: options.subject,
        text: options.text
      });
    }
  };
}

// Login controller
exports.loginUser = async (req, res) => {
  const { identifier, email, password } = req.body;
  const loginIdentifier = identifier || email; // backward compatible with old clients
  
  try {
    if (!loginIdentifier || !password) {
      return res.status(400).json({ message: 'Identifier and password are required' });
    }

    // Decide whether identifier looks like email or phone
    const isEmail = loginIdentifier.includes('@');
    const query = isEmail ? { email: loginIdentifier.toLowerCase() } : { phone: loginIdentifier };

    const user = await User.findOne(query);
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Explicitly reject Admins logging in via the standard Portal
    if (user.isAdmin) {
      return res.status(403).json({ message: 'Administrators must log in via the Admin Portal.' });
    }

    const token = jwt.sign(
      { userId: user._id, isAdmin: user.isAdmin },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        isAdmin: user.isAdmin
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Admin Login Controller
exports.adminLogin = async (req, res) => {
  const { identifier, email, password } = req.body;
  const loginIdentifier = identifier || email;
  
  try {
    if (!loginIdentifier || !password) {
      return res.status(400).json({ message: 'Identifier and password are required' });
    }

    const isEmail = loginIdentifier.includes('@');
    const query = isEmail ? { email: loginIdentifier.toLowerCase() } : { phone: loginIdentifier };

    const user = await User.findOne(query);
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Explicitly verify Admin privileges
    if (!user.isAdmin) {
      return res.status(403).json({ message: 'Unauthorized. Admin privileges required to access this portal.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user._id, isAdmin: user.isAdmin },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        isAdmin: user.isAdmin
      }
    });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get all users (Admin only)
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password -resetCode -resetCodeExpiresAt');
    res.json(users);
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get current user profile (for hydrating frontend context)
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({
      id: user._id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      isAdmin: user.isAdmin
    });
  } catch (err) {
    console.error('Error fetching current user:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Toggle a user's admin status (Admin only)
exports.toggleAdminStatus = async (req, res) => {
  try {
    const userToToggle = await User.findById(req.params.id);
    
    if (!userToToggle) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent administrators from demoting themselves by accident
    if (userToToggle._id.toString() === req.user.userId) {
      return res.status(400).json({ message: 'You cannot change your own administrator status.' });
    }

    userToToggle.isAdmin = !userToToggle.isAdmin;
    await userToToggle.save();
    
    // Return sanitized user object
    res.json({
      _id: userToToggle._id,
      name: userToToggle.name,
      email: userToToggle.email,
      phone: userToToggle.phone,
      isAdmin: userToToggle.isAdmin
    });
  } catch (err) {
    console.error('Error toggling admin status:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Register controller
exports.registerUser = async (req, res) => {
  const { name, email, phone, password } = req.body;
  
  try {
    if (!phone) {
      return res.status(400).json({ message: 'Phone number is required' });
    }

    let existing = await User.findOne({ $or: [{ email }, { phone }] });
    if (existing) {
      return res.status(400).json({ message: 'User with this email or phone already exists' });
    }

    const user = new User({ name, email, phone, password });
    await user.save();

    const token = jwt.sign(
      { userId: user._id, isAdmin: user.isAdmin },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        isAdmin: user.isAdmin
      }
    });
  } catch (err) {
    console.error('Registration error:', err);
    
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(val => val.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    
    res.status(500).json({ message: 'Server error' });
  }
};

// Request password reset (send code)
exports.requestPasswordReset = async (req, res) => {
  const { email } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) {
      // Do not reveal whether email exists
      return res.status(200).json({ message: 'If an account exists, a reset code has been sent.' });
    }

    // 6-digit numeric code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    user.resetCode = code;
    user.resetCodeExpiresAt = expiresAt;
    await user.save();

    const transporter = getMailTransport();
    const from = process.env.MAIL_FROM || process.env.SMTP_USER || 'no-reply@coolcouture.local';

    // Try to send email, but don't fail the whole request if mail sending breaks
    try {
      await transporter.sendMail({
        from,
        to: user.email,
        subject: 'Cool Couture – Password Reset Code',
        text: `Your password reset code is ${code}. It is valid for 15 minutes.`
      });
    } catch (mailErr) {
      console.error('Error sending reset email:', mailErr);
    }

    res.json({ message: 'If an account exists, a reset code has been sent.' });
  } catch (err) {
    console.error('Request password reset error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Reset password with code
exports.resetPasswordWithCode = async (req, res) => {
  const { email, code, newPassword } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user || !user.resetCode || !user.resetCodeExpiresAt) {
      return res.status(400).json({ message: 'Invalid or expired reset code' });
    }

    if (user.resetCode !== code) {
      return res.status(400).json({ message: 'Invalid or expired reset code' });
    }

    if (user.resetCodeExpiresAt < new Date()) {
      return res.status(400).json({ message: 'Invalid or expired reset code' });
    }

    user.password = newPassword;
    user.resetCode = null;
    user.resetCodeExpiresAt = null;
    await user.save();

    res.json({ message: 'Password has been updated successfully' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
