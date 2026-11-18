const router = require('express').Router();
const c = require('../../controllers/slot.controller');
const { authenticate } = require('../../middleware/authenticate');
const { authorize } = require('../../middleware/authorize');

router.use(authenticate); // everyone must be logged in

// Everyone (student, staff, admin) can READ
router.get('/', c.list);
router.get('/:id', c.get);

// Only staff and admin can WRITE
router.post('/', authorize('staff', 'admin'), c.create);
router.put('/:id', authorize('staff', 'admin'), c.replace);
router.patch('/:id', authorize('staff', 'admin'), c.update);
router.delete('/:id', authorize('staff', 'admin'), c.remove);

module.exports = router;