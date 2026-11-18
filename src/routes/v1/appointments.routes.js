const router = require('express').Router();
const c = require('../../controllers/appointment.controller');
const { authenticate } = require('../../middleware/authenticate');
const { authorize } = require('../../middleware/authorize');

router.use(authenticate); // everyone must be logged in

router.post('/', authorize('student'), c.create);   // only students book
router.get('/', c.list);                            // student: own, staff/admin: all
router.get('/:id', c.get);                          // student: only own
router.patch('/:id/status', c.changeStatus);        // rules are inside the service

module.exports = router;