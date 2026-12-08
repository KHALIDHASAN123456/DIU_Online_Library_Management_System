const router = require('express').Router();
const Category = require('../models/Category');
const Book = require('../models/Book');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');

const staff = [protect, authorize('librarian', 'admin')];

// GET /api/categories   (public) - with book counts
router.get('/', wrap(async (req, res) => {
  const [cats, counts] = await Promise.all([
    Category.find().sort({ name: 1 }).lean(),
    Book.aggregate([{ $match: { status: { $ne: 'Archived' } } }, { $group: { _id: '$category', n: { $sum: 1 } } }]),
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  res.json({ categories: cats.map((c) => ({ ...c, bookCount: map[String(c._id)] || 0 })) });
}));

router.post('/', staff, wrap(async (req, res) => {
  const { name, description } = req.body;
  if (!name || !name.trim()) throw httpError(400, 'Category name is required');
  res.status(201).json({ category: await Category.create({ name, description }) });
}));

router.put('/:id', staff, wrap(async (req, res) => {
  const { name, description } = req.body;
  if (!name || !name.trim()) throw httpError(400, 'Category name is required');
  const cat = await Category.findByIdAndUpdate(req.params.id, { name, description }, { new: true, runValidators: true });
  if (!cat) throw httpError(404, 'Category not found');
  res.json({ category: cat });
}));

router.delete('/:id', staff, wrap(async (req, res) => {
  if (await Book.exists({ category: req.params.id })) throw httpError(400, 'This category still has books. Move or remove them first');
  const cat = await Category.findByIdAndDelete(req.params.id);
  if (!cat) throw httpError(404, 'Category not found');
  res.json({ message: 'Category deleted' });
}));

module.exports = router;
