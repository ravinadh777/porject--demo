const express = require('express');
const { body, validationResult, param } = require('express-validator');
const User = require('../models/User');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
};

// GET all users
router.get('/', async (req, res) => {
  try {
    const { search, role, limit = 100, skip = 0 } = req.query;
    const query = { isActive: true };
    if (role) query.role = role;
    if (search) query.$text = { $search: search };
    const users = await User.find(query).sort({ createdAt: -1 }).limit(parseInt(limit)).skip(parseInt(skip));
    const total = await User.countDocuments(query);
    res.json({ users, total, limit: parseInt(limit), skip: parseInt(skip) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET user by ID
router.get('/:id',
  param('id').isMongoId().withMessage('Invalid user ID'),
  validate,
  async (req, res) => {
    try {
      const user = await User.findById(req.params.id);
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json({ user });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST create user
router.post('/',
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('role').optional().isIn(['Admin', 'Manager', 'Engineer', 'User']),
  body('department').optional().trim(),
  validate,
  async (req, res) => {
    try {
      const existing = await User.findOne({ email: req.body.email });
      if (existing) return res.status(409).json({ error: 'Email already exists' });
      const user = new User(req.body);
      await user.save();
      res.status(201).json({ user, message: 'User created successfully' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// PUT update user
router.put('/:id',
  param('id').isMongoId().withMessage('Invalid user ID'),
  body('name').optional().trim().isLength({ min: 2 }),
  body('email').optional().isEmail().normalizeEmail(),
  body('role').optional().isIn(['Admin', 'Manager', 'Engineer', 'User']),
  validate,
  async (req, res) => {
    try {
      const user = await User.findByIdAndUpdate(
        req.params.id,
        { ...req.body },
        { new: true, runValidators: true }
      );
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json({ user, message: 'User updated successfully' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE user (soft delete)
router.delete('/:id',
  param('id').isMongoId().withMessage('Invalid user ID'),
  validate,
  async (req, res) => {
    try {
      const user = await User.findByIdAndDelete(req.params.id);
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json({ message: 'User deleted successfully', userId: req.params.id });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;
