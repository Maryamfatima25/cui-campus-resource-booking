const router = require('express').Router();
const c = require('../../controllers/user.controller');
const { authenticate } = require('../../middleware/authenticate');
const { authorize } = require('../../middleware/authorize');

router.use(authenticate, authorize('admin')); // admins only

router.get('/', c.list);
router.patch('/:id/role', c.setRole);

module.exports = router;