const router = require('express').Router();
const ctrl = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

router.post('/register', ctrl.register);
router.post('/login', ctrl.login);
router.post('/token', ctrl.issueBearerToken);

router.post('/api-keys', authenticate, ctrl.createApiKey);
router.get('/whoami', authenticate, ctrl.whoami);

module.exports = router;
