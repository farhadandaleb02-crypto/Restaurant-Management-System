const MenuItem = require('../models/MenuItem');
const Category = require('../models/Category');

async function index(req, res, next) {
  try {
    const menuItems = await MenuItem.find().populate('category').sort('name');
    res.render('menu-items/index', { title: 'Menu Items', menuItems });
  } catch (error) {
    next(error);
  }
}

async function createForm(req, res, next) {
  try {
    const categories = await Category.find().sort('name');
    res.render('menu-items/form', {
      title: 'New Menu Item',
      menuItem: {},
      categories,
      action: '/menu-items',
    });
  } catch (error) {
    next(error);
  }
}

async function store(req, res, next) {
  try {
    await MenuItem.create(menuItemData(req.body, req.file));
    res.redirect('/menu-items');
  } catch (error) {
    next(error);
  }
}

async function editForm(req, res, next) {
  try {
    const [menuItem, categories] = await Promise.all([
      MenuItem.findById(req.params.id),
      Category.find().sort('name'),
    ]);
    res.render('menu-items/form', {
      title: 'Edit Menu Item',
      menuItem,
      categories,
      action: `/menu-items/${menuItem.id}?_method=PUT`,
    });
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    await MenuItem.findByIdAndUpdate(req.params.id, menuItemData(req.body, req.file), { runValidators: true });
    res.redirect('/menu-items');
  } catch (error) {
    next(error);
  }
}

async function destroy(req, res, next) {
  try {
    await MenuItem.findByIdAndDelete(req.params.id);
    res.redirect('/menu-items');
  } catch (error) {
    next(error);
  }
}

async function apiIndex(req, res, next) {
  try {
    res.json(await MenuItem.find().populate('category').sort('name'));
  } catch (error) {
    next(error);
  }
}

async function apiShow(req, res, next) {
  try {
    res.json(await MenuItem.findById(req.params.id).populate('category'));
  } catch (error) {
    next(error);
  }
}

async function apiStore(req, res, next) {
  try {
    res.status(201).json(await MenuItem.create(menuItemData(req.body, req.file)));
  } catch (error) {
    next(error);
  }
}

async function apiUpdate(req, res, next) {
  try {
    const updateData = menuItemData(req.body, req.file);

    res.json(await MenuItem.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true }));
  } catch (error) {
    next(error);
  }
}

async function apiDestroy(req, res, next) {
  try {
    await MenuItem.findByIdAndDelete(req.params.id);
    res.json({ message: 'Menu item deleted' });
  } catch (error) {
    next(error);
  }
}

function menuItemData(body, file) {
  const data = {
    name: body.name,
    description: body.description,
    price: Number(body.price || 0),
    category: body.category,
    isAvailable: body.isAvailable === 'on' || body.isAvailable === true || body.isAvailable === 'true',
  };

  if (file) {
    data.imagePath = `/uploads/menu-items/${file.filename}`;
  }

  return data;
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
