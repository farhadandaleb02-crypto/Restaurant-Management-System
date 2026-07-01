const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');

async function dashboard(req, res, next) {
  try {
    if (req.user.role === 'customer') {
      return res.redirect('/customer/dashboard');
    }

    const [totalCategories, totalMenuItems, totalOrders, pendingOrders, completedOrders, sales] =
      await Promise.all([
        Category.countDocuments(),
        MenuItem.countDocuments(),
        Order.countDocuments(),
        Order.countDocuments({ status: 'pending' }),
        Order.countDocuments({ status: 'completed' }),
        Order.aggregate([
          { $match: { paymentStatus: 'paid' } },
          { $group: { _id: null, total: { $sum: '$total' } } },
        ]),
      ]);

    res.render('dashboard', {
      title: 'Dashboard',
      stats: {
        totalCategories,
        totalMenuItems,
        totalOrders,
        pendingOrders,
        completedOrders,
        totalSales: sales[0]?.total || 0,
      },
    });
  } catch (error) {
    next(error);
  }
}

function customerDashboard(req, res) {
  res.render('customer/dashboard', { title: 'Customer Dashboard' });
}

module.exports = { customerDashboard, dashboard };
