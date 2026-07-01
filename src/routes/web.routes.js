const router = require('express').Router();
const authController = require('../controllers/auth.controller');
const categoryController = require('../controllers/category.controller');
const dashboardController = require('../controllers/dashboard.controller');
const menuController = require('../controllers/menu.controller');
const orderController = require('../controllers/order.controller');
const staffController = require('../controllers/staff.controller');
const { ensureLoggedIn } = require('../middlewares/auth.middleware');
const { requireRoles } = require('../middlewares/role.middleware');
const { upload } = require('../middlewares/upload.middleware');

router.get('/', (req, res) => res.redirect(req.user ? '/dashboard' : '/login'));

router.get('/register', authController.showRegister);
router.post('/register', authController.registerWeb);
router.get('/verify-otp', authController.showVerifyOtp);
router.post('/verify-otp', authController.verifyOtpWeb);
router.post('/resend-otp', authController.resendOtpWeb);
router.get('/login', authController.showLogin);
router.post('/login', authController.loginWeb);
router.post('/logout', authController.logoutWeb);

router.get('/dashboard', ensureLoggedIn, dashboardController.dashboard);
router.get('/customer/dashboard', ensureLoggedIn, requireRoles('customer'), dashboardController.customerDashboard);

router.get('/staff', ensureLoggedIn, requireRoles('owner', 'manager'), staffController.index);
router.get('/staff/create', ensureLoggedIn, requireRoles('owner', 'manager'), staffController.createForm);
router.post('/staff', ensureLoggedIn, requireRoles('owner', 'manager'), staffController.store);
router.get('/staff/:id/edit', ensureLoggedIn, requireRoles('owner', 'manager'), staffController.editForm);
router.put('/staff/:id', ensureLoggedIn, requireRoles('owner', 'manager'), staffController.update);
router.delete('/staff/:id', ensureLoggedIn, requireRoles('owner', 'manager'), staffController.destroy);

router.get('/categories', ensureLoggedIn, requireRoles('owner', 'manager'), categoryController.index);
router.get('/categories/new', ensureLoggedIn, requireRoles('owner', 'manager'), categoryController.createForm);
router.post('/categories', ensureLoggedIn, requireRoles('owner', 'manager'), categoryController.store);
router.get('/categories/:id/edit', ensureLoggedIn, requireRoles('owner', 'manager'), categoryController.editForm);
router.put('/categories/:id', ensureLoggedIn, requireRoles('owner', 'manager'), categoryController.update);
router.delete('/categories/:id', ensureLoggedIn, requireRoles('owner', 'manager'), categoryController.destroy);

router.get('/menu-items', ensureLoggedIn, requireRoles('owner', 'manager', 'customer'), menuController.index);
router.get('/menu-items/new', ensureLoggedIn, requireRoles('owner', 'manager'), menuController.createForm);
router.post('/menu-items', ensureLoggedIn, requireRoles('owner', 'manager'), upload.single('image'), menuController.store);
router.get('/menu-items/:id/edit', ensureLoggedIn, requireRoles('owner', 'manager'), menuController.editForm);
router.put(
  '/menu-items/:id',
  ensureLoggedIn,
  requireRoles('owner', 'manager'),
  upload.single('image'),
  menuController.update
);
router.delete('/menu-items/:id', ensureLoggedIn, requireRoles('owner', 'manager'), menuController.destroy);

router.get('/orders', ensureLoggedIn, orderController.index);
router.get('/orders/new', ensureLoggedIn, requireRoles('owner', 'manager', 'waiter', 'customer'), orderController.createForm);
router.post('/orders', ensureLoggedIn, requireRoles('owner', 'manager', 'waiter', 'customer'), orderController.store);
router.get('/orders/:id/edit', ensureLoggedIn, requireRoles('owner', 'manager', 'waiter', 'kitchen'), orderController.editForm);
router.put('/orders/:id', ensureLoggedIn, orderController.update);
router.delete('/orders/:id', ensureLoggedIn, requireRoles('owner', 'manager', 'waiter'), orderController.destroy);

module.exports = router;
