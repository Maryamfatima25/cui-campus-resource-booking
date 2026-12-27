const router = require('express').Router();
const c = require('../../controllers/slot.controller');

// Public resource browsing: no login required.
router.get('/', c.list);
router.get('/:id', c.get);

module.exports = router;
