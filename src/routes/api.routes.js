const router = require('express').Router();
const authController = require('../controllers/auth.controller');
const categoryController = require('../controllers/category.controller');
const menuController = require('../controllers/menu.controller');
const orderController = require('../controllers/order.controller');
const staffController = require('../controllers/staff.controller');
const { authenticateJwt } = require('../middlewares/auth.middleware');
const { requireRoles } = require('../middlewares/role.middleware');
const { upload } = require('../middlewares/upload.middleware');

router.post('/auth/register', authController.registerApi);
router.post('/auth/login', authController.loginApi);
router.post('/auth/verify-otp', authController.verifyOtpApi);
router.post('/auth/resend-otp', authController.resendOtpApi);
router.get('/auth/profile', authenticateJwt, authController.profileApi);

router.use(authenticateJwt);

router.get('/staff', requireRoles('owner', 'manager'), staffController.apiIndex);
router.post('/staff', requireRoles('owner', 'manager'), staffController.apiStore);
router.get('/staff/:id', requireRoles('owner', 'manager'), staffController.apiShow);
router.put('/staff/:id', requireRoles('owner', 'manager'), staffController.apiUpdate);
router.delete('/staff/:id', requireRoles('owner', 'manager'), staffController.apiDestroy);

router.get('/categories', categoryController.apiIndex);
router.get('/categories/:id', categoryController.apiShow);
router.post('/categories', requireRoles('owner', 'manager'), categoryController.apiStore);
router.put('/categories/:id', requireRoles('owner', 'manager'), categoryController.apiUpdate);
router.delete('/categories/:id', requireRoles('owner', 'manager'), categoryController.apiDestroy);

router.get('/menu-items', menuController.apiIndex);
router.get('/menu-items/:id', menuController.apiShow);
router.post('/menu-items', requireRoles('owner', 'manager'), upload.single('image'), menuController.apiStore);
router.put('/menu-items/:id', requireRoles('owner', 'manager'), upload.single('image'), menuController.apiUpdate);
router.delete('/menu-items/:id', requireRoles('owner', 'manager'), menuController.apiDestroy);

router.get('/orders', orderController.apiIndex);
router.get('/orders/:id', orderController.apiShow);
router.post('/orders', requireRoles('owner', 'manager', 'waiter', 'customer'), orderController.apiStore);
router.put('/orders/:id', orderController.apiUpdate);
router.delete('/orders/:id', orderController.apiDestroy);

module.exports = router;
