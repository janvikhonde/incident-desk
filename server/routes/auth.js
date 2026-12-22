const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const sign = (user) =>
  jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role
});

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};

  if (![name, email, password].every(
    (v) => typeof v === 'string' && v.trim()
  )) {
    return res.status(400).json({
      message: 'Name, email and password are required'
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      message: 'Password must be at least 8 characters'
    });
  }

  try {
    const hash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hash,
      role: 'reporter'
    });

    res.status(201).json({
      token: sign(user),
      user: publicUser(user)
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'Email already registered'
      });
    }

    return res.status(500).json({
      message: 'Registration failed'
    });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({
      message: 'Email and password are required'
    });
  }

  const user = await User.findOne({
    email: email.trim().toLowerCase()
  });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({
      message: 'Invalid email or password'
    });
  }

  res.json({
    token: sign(user),
    user: publicUser(user)
  });
});

module.exports = router;