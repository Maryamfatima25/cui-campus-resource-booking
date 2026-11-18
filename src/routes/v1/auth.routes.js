const router = require('express').Router();
const c = require('../../controllers/auth.controller');
const { authenticate } = require('../../middleware/authenticate');

router.post('/register', c.register);
router.post('/login', c.login);
router.post('/refresh', c.refresh);
router.post('/logout', c.logout);
router.get('/me', authenticate, c.me);

module.exports = router;