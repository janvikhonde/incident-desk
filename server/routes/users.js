const router = require('express').Router();
const User = require('../models/User');

router.get('/engineers', async (req, res, next) => {
  if (req.user.role !== 'engineer') {
    return res.status(403).json({ message: 'Only engineers can view engineers' });
  }

  try {
    const engineers = await User.find({ role: 'engineer' })
      .select('name email role')
      .sort({ name: 1 });
    return res.json(engineers.map((user) => ({
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    })));
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
