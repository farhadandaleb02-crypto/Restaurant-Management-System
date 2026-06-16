const Category = require('../models/Category');

async function index(req, res, next) {
  try {
    const categories = await Category.find().sort('name');
    res.render('categories/index', { title: 'Categories', categories });
  } catch (error) {
    next(error);
  }
}

function createForm(req, res) {
  res.render('categories/form', { title: 'New Category', category: {}, action: '/categories' });
}

async function store(req, res, next) {
  try {
    await Category.create({ name: req.body.name, description: req.body.description });
    res.redirect('/categories');
  } catch (error) {
    next(error);
  }
}

async function editForm(req, res, next) {
  try {
    const category = await Category.findById(req.params.id);
    res.render('categories/form', {
      title: 'Edit Category',
      category,
      action: `/categories/${category.id}?_method=PUT`,
    });
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    await Category.findByIdAndUpdate(req.params.id, req.body, { runValidators: true });
    res.redirect('/categories');
  } catch (error) {
    next(error);
  }
}

async function destroy(req, res, next) {
  try {
    await Category.findByIdAndDelete(req.params.id);
    res.redirect('/categories');
  } catch (error) {
    next(error);
  }
}

async function apiIndex(req, res, next) {
  try {
    res.json(await Category.find().sort('name'));
  } catch (error) {
    next(error);
  }
}

async function apiShow(req, res, next) {
  try {
    res.json(await Category.findById(req.params.id));
  } catch (error) {
    next(error);
  }
}

async function apiStore(req, res, next) {
  try {
    res.status(201).json(await Category.create(req.body));
  } catch (error) {
    next(error);
  }
}

async function apiUpdate(req, res, next) {
  try {
    res.json(await Category.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }));
  } catch (error) {
    next(error);
  }
}

async function apiDestroy(req, res, next) {
  try {
    await Category.findByIdAndDelete(req.params.id);
    res.json({ message: 'Category deleted' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  apiDestroy,
  apiIndex,
  apiShow,
  apiStore,
  apiUpdate,
  createForm,
  destroy,
  editForm,
  index,
  store,
  update,
};
