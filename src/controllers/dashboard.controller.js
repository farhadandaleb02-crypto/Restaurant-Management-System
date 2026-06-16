const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');

async function dashboard(req, res, next) {
  try {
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

module.exports = { dashboard };
