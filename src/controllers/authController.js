const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const emailPattern = /^\S+@\S+\.\S+$/;
const minimumPasswordLength = 8;
const maximumPasswordBytes = 72;

async function registerUser(req, res, next) {
  const { name: submittedName, email: submittedEmail, password } = req.body || {};
  const name = typeof submittedName === 'string' ? submittedName.trim() : '';
  const email =
    typeof submittedEmail === 'string' ? submittedEmail.trim().toLowerCase() : '';

  if (!name || !email || typeof password !== 'string' || password.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Name, email, and password are required.',
    });
  }

  if (name.length < 2 || name.length > 100) {
    return res.status(400).json({
      success: false,
      message: 'Name must be between 2 and 100 characters.',
    });
  }

  if (!emailPattern.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email address.',
    });
  }

  if (
    password.length < minimumPasswordLength ||
    Buffer.byteLength(password, 'utf8') > maximumPasswordBytes
  ) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 8 characters and no more than 72 bytes.',
    });
  }

  try {
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashedPassword });

    return res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    return next(error);
  }
}

async function loginUser(req, res, next) {
  const { email: submittedEmail, password } = req.body || {};
  const email =
    typeof submittedEmail === 'string' ? submittedEmail.trim().toLowerCase() : '';

  if (!email || typeof password !== 'string' || password.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Email and password are required.',
    });
  }

  if (!emailPattern.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email address.',
    });
  }

  try {
    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: '1d',
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    return next(error);
  }
}

function getCurrentUser(req, res) {
  const user = req.user;

  return res.status(200).json({
    success: true,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
}

module.exports = { registerUser, loginUser, getCurrentUser };
