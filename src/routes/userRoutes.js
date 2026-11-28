const router = require('express').Router();
const controller = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
router.use(protect, authorize('admin'));
router.get('/', controller.listUsers);
router.get('/:id', controller.getUser);
router.patch('/:id', controller.updateUser);
module.exports = router;
