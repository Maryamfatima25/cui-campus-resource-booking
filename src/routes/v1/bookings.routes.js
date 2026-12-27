const router = require('express').Router();
const c = require('../../controllers/booking.controller');
const { authenticate } = require('../../middleware/authenticate');
const { authorize } = require('../../middleware/authorize');

router.use(authenticate);

router.post('/', authorize('student'), c.create);
router.get('/mine', authorize('student'), c.mine);
router.patch('/:id/status', authorize('staff'), c.changeStatus);

module.exports = router;
