const router = require('express').Router();

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./users.routes'));
router.use('/resources', require('./resources.routes'));
router.use('/bookings', require('./bookings.routes'));
router.use('/slots', require('./slots.routes'));
router.use('/appointments', require('./appointments.routes'));
// the nested URL /slots/:id/appointments is added in Step 6

module.exports = router;
