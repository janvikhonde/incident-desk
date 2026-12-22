const router = require('express').Router();
const mongoose = require('mongoose');
const Incident = require('../models/Incident');

const categories = ['bug', 'outage', 'security', 'performance', 'other'];
const priorities = ['low', 'medium', 'high', 'critical'];
const statuses = ['open', 'in_progress', 'resolved', 'closed'];

const validObjectId = (value) =>
  typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);

router.post('/', async (req, res, next) => {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : {};
  const { title, description, category, priority, assignedTo } = body;

  if (![title, description].every(
    (value) => typeof value === 'string' && value.trim()
  )) {
    return res.status(400).json({
      message: 'Title and description are required'
    });
  }

  if (!categories.includes(category)) {
    return res.status(400).json({ message: 'Invalid incident category' });
  }

  if (!priorities.includes(priority)) {
    return res.status(400).json({ message: 'Invalid incident priority' });
  }

  if (assignedTo != null && !validObjectId(assignedTo)) {
    return res.status(400).json({ message: 'Invalid assignedTo user ID' });
  }

  try {
    const incident = await Incident.create({
      title,
      description,
      category,
      priority,
      createdBy: req.user.id,
      ...(assignedTo != null ? { assignedTo } : {})
    });

    return res.status(201).json(incident);
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  const { status } = req.query;

  if (status !== undefined && (
    typeof status !== 'string' || !statuses.includes(status)
  )) {
    return res.status(400).json({ message: 'Invalid incident status filter' });
  }

  try {
    const filter = status ? { status } : {};
    const incidents = await Incident.find(filter).sort({ createdAt: -1 });
    return res.json(incidents);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  if (!validObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid incident ID' });
  }

  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ message: 'Incident not found' });
    }
    return res.json(incident);
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  if (!validObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid incident ID' });
  }

  const { status } = req.body || {};
  if (!statuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid incident status' });
  }

  try {
    const incident = await Incident.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!incident) {
      return res.status(404).json({ message: 'Incident not found' });
    }
    return res.json(incident);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
