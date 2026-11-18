const router = require('express').Router();

router.use('/slots', require('./slots.routes'));
// appointments routes will be added in Step 5

module.exports = router;