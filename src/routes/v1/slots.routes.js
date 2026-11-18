const router = require('express').Router();
const c = require('../../controllers/slot.controller');
const appointments = require('../../controllers/appointment.controller');
const { authenticate } = require('../../middleware/authenticate');
const { authorize } = require('../../middleware/authorize');

router.use(authenticate); // everyone must be logged in

// Everyone (student, staff, admin) can READ slots
router.get('/', c.list);
router.get('/:id', c.get);

// NESTED URL: the appointments of ONE slot. Staff and admin only.
router.get('/:id/appointments', authorize('staff', 'admin'), appointments.listForSlot);

// Only staff and admin can WRITE slots
router.post('/', authorize('staff', 'admin'), c.create);
router.put('/:id', authorize('staff', 'admin'), c.replace);
router.patch('/:id', authorize('staff', 'admin'), c.update);
router.delete('/:id', authorize('staff', 'admin'), c.remove);

module.exports = router;