const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const { calculateTax } = require('../utils/calculateTax');

async function index(req, res, next) {
  try {
    const orders = await ordersForUser(req.user).populate('customer createdBy').sort('-createdAt');
    res.render('orders/index', { title: 'Orders', orders });
  } catch (error) {
    next(error);
  }
}

async function createForm(req, res, next) {
  try {
    const menuItems = await MenuItem.find({ isAvailable: true }).sort('name');
    res.render('orders/form', {
      title: 'New Order',
      order: { items: [] },
      menuItems,
      action: '/orders',
    });
  } catch (error) {
    next(error);
  }
}

async function store(req, res, next) {
  try {
    await Order.create(await orderData(req.body, req.user));
    res.redirect('/orders');
  } catch (error) {
    next(error);
  }
}

async function editForm(req, res, next) {
  try {
    const [order, menuItems] = await Promise.all([Order.findById(req.params.id), MenuItem.find().sort('name')]);
    res.render('orders/form', {
      title: 'Edit Order',
      order,
      menuItems,
      action: `/orders/${order.id}?_method=PUT`,
    });
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    const order = await Order.findById(req.params.id);

    if (!canUpdateOrder(req.user, req.body)) {
      return res.status(403).render('error', { title: 'Forbidden', message: 'You cannot update this order.' });
    }

    Object.assign(order, await orderData(req.body, req.user, order));
    await order.save();
    return res.redirect('/orders');
  } catch (error) {
    return next(error);
  }
}

async function destroy(req, res, next) {
  try {
    await Order.findByIdAndDelete(req.params.id);
    res.redirect('/orders');
  } catch (error) {
    next(error);
  }
}

async function apiIndex(req, res, next) {
  try {
    res.json(await ordersForUser(req.user).populate('customer createdBy').sort('-createdAt'));
  } catch (error) {
    next(error);
  }
}

async function apiShow(req, res, next) {
  try {
    const order = await Order.findById(req.params.id).populate('customer createdBy');

    if (!canViewOrder(req.user, order)) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    return res.json(order);
  } catch (error) {
    return next(error);
  }
}

async function apiStore(req, res, next) {
  try {
    const order = await Order.create(await orderData(req.body, req.user));
    res.status(201).json(order);
  } catch (error) {
    next(error);
  }
}

async function apiUpdate(req, res, next) {
  try {
    const order = await Order.findById(req.params.id);

    if (!canUpdateOrder(req.user, req.body)) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    Object.assign(order, await orderData(req.body, req.user, order));
    await order.save();
    return res.json(order);
  } catch (error) {
    return next(error);
  }
}

async function apiDestroy(req, res, next) {
  try {
    const order = await Order.findById(req.params.id);

    if (!['owner', 'manager', 'waiter'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    await order.deleteOne();
    return res.json({ message: 'Order deleted' });
  } catch (error) {
    return next(error);
  }
}

function ordersForUser(user) {
  if (['owner', 'manager'].includes(user.role)) {
    return Order.find();
  }

  if (user.role === 'customer') {
    return Order.find({ customer: user._id });
  }

  return Order.find({ createdBy: user._id });
}

function canViewOrder(user, order) {
  if (!order) return false;
  if (['owner', 'manager'].includes(user.role)) return true;
  if (user.role === 'customer') return String(order.customer) === String(user._id);
  return String(order.createdBy) === String(user._id) || ['waiter', 'kitchen'].includes(user.role);
}

function canUpdateOrder(user, body) {
  if (['owner', 'manager', 'waiter'].includes(user.role)) return true;
  return user.role === 'kitchen' && ['preparing', 'ready'].includes(body.status);
}

async function orderData(body, user, existingOrder = {}) {
  const items = await normalizeItems(body.items || []);
  const subtotal = Number(items.reduce((sum, item) => sum + item.quantity * item.price, 0).toFixed(2));
  const tax = calculateTax(subtotal);

  return {
    customerName: body.customerName || user.name,
    customer: user.role === 'customer' ? user._id : body.customer || existingOrder.customer,
    items,
    orderType: body.orderType || existingOrder.orderType || 'dine-in',
    tableNumber: body.tableNumber,
    deliveryAddress: body.deliveryAddress,
    subtotal,
    tax,
    total: Number((subtotal + tax).toFixed(2)),
    paymentStatus: body.paymentStatus || existingOrder.paymentStatus || 'unpaid',
    status: body.status || existingOrder.status || 'pending',
    createdBy: existingOrder.createdBy || user._id,
  };
}

async function normalizeItems(itemsInput) {
  const rows = Array.isArray(itemsInput) ? itemsInput : [itemsInput];
  const selectedRows = rows.filter((item) => item && item.menuItem && Number(item.quantity) > 0);

  return Promise.all(
    selectedRows.map(async (item) => {
      const menuItem = await MenuItem.findById(item.menuItem);
      const price = Number(item.price || menuItem?.price || 0);

      return {
        menuItem: item.menuItem,
        name: item.name || menuItem?.name || 'Menu item',
        quantity: Number(item.quantity),
        price,
      };
    })
  );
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
