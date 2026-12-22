
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
app.use(cors());
app.use(express.json());

// JWT middleware
const auth = require('./middleware/auth');

// Health check route
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Protected test route
app.get('/api/protected', auth, (req, res) => {
  res.json({
    message: 'You accessed a protected route successfully!',
    user: req.user
  });
});

// Authentication routes
app.use('/api/auth', require('./routes/auth'));

// Incident routes
app.use('/api/incidents', auth, require('./routes/incidents'));

// User directory routes
app.use('/api/users', auth, require('./routes/users'));

// Unknown routes
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Central error handler
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({
    message: status < 500 ? 'Invalid request' : 'Something went wrong',
  });
});

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is missing in .env');
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Startup failed:', err.message);
    process.exit(1);
  }
}

start();
