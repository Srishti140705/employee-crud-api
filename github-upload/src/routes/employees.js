const router = require('express').Router();
const ctrl = require('../controllers/employeeController');
const { authenticate, requireScope } = require('../middleware/auth');

const read = requireScope('employees:read');
const write = requireScope('employees:write');

// Every route accepts Basic, Bearer, JWT, OAuth 2.0 or API key + secret
router.use(authenticate);

router.get('/', read, ctrl.list);
router.get('/:id', read, ctrl.getOne);
router.post('/', write, ctrl.create);
router.put('/:id', write, ctrl.replace);
router.patch('/:id', write, ctrl.update);
router.delete('/:id', write, ctrl.remove);

module.exports = router;
