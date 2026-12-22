const router = require('express').Router();
const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const User = require('../models/User');

const categories = ['bug', 'outage', 'security', 'performance', 'other'];
const priorities = ['low', 'medium', 'high', 'critical'];
const statuses = ['open', 'in_progress', 'resolved', 'closed'];

const validObjectId = (value) =>
  typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);

const isEngineer = (req) => req.user.role === 'engineer';
const hasIncidentRole = (req) =>
  req.user.role === 'reporter' || isEngineer(req);

router.post('/', async (req, res, next) => {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : {};
  const { title, description, category, priority, assignedTo } = body;

  if (assignedTo != null && !isEngineer(req)) {
    return res.status(403).json({ message: 'Only engineers can assign incidents' });
  }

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
    if (assignedTo != null) {
      const assignee = await User.findOne({ _id: assignedTo, role: 'engineer' });
      if (!assignee) {
        return res.status(400).json({ message: 'Assignee must be an engineer' });
      }
    }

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
  if (!hasIncidentRole(req)) {
    return res.status(403).json({ message: 'Insufficient permissions' });
  }

  const { status } = req.query;

  if (status !== undefined && (
    typeof status !== 'string' || !statuses.includes(status)
  )) {
    return res.status(400).json({ message: 'Invalid incident status filter' });
  }

  try {
    const filter = {
      ...(status ? { status } : {}),
      ...(isEngineer(req) ? {} : { createdBy: req.user.id })
    };
    const incidents = await Incident.find(filter).sort({ createdAt: -1 });
    return res.json(incidents);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  if (!hasIncidentRole(req)) {
    return res.status(403).json({ message: 'Insufficient permissions' });
  }

  if (!validObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid incident ID' });
  }

  try {
    const filter = {
      _id: req.params.id,
      ...(isEngineer(req) ? {} : { createdBy: req.user.id })
    };
    const incident = await Incident.findOne(filter);
    if (!incident) {
      return res.status(404).json({ message: 'Incident not found' });
    }
    return res.json(incident);
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  if (!isEngineer(req)) {
    return res.status(403).json({ message: 'Only engineers can change incident status' });
  }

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

router.patch('/:id/assign', async (req, res, next) => {
  if (!isEngineer(req)) {
    return res.status(403).json({ message: 'Only engineers can assign incidents' });
  }

  if (!validObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid incident ID' });
  }

  const { assignedTo } = req.body || {};
  if (!validObjectId(assignedTo)) {
    return res.status(400).json({ message: 'Invalid assignedTo user ID' });
  }

  try {
    const assignee = await User.findOne({ _id: assignedTo, role: 'engineer' });
    if (!assignee) {
      return res.status(400).json({ message: 'Assignee must be an engineer' });
    }

    const incident = await Incident.findByIdAndUpdate(
      req.params.id,
      { assignedTo },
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
