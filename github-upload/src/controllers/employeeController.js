const Employee = require('../models/Employee');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const EDITABLE = ['firstName', 'lastName', 'email', 'phone', 'department', 'position', 'salary', 'dateOfJoining', 'isActive'];
const REQUIRED = ['firstName', 'lastName', 'email', 'department', 'position', 'salary'];
const SORTABLE = ['firstName', 'lastName', 'email', 'department', 'position', 'salary', 'dateOfJoining', 'createdAt'];

const pick = (body = {}) => Object.fromEntries(EDITABLE.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// POST /api/employees
exports.create = asyncHandler(async (req, res) => {
  const employee = await Employee.create(pick(req.body));
  res.status(201).json({ success: true, data: employee });
});

// GET /api/employees?page=&limit=&department=&isActive=&search=&sort=
exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);

  const filter = {};
  if (req.query.department) filter.department = new RegExp(`^${escapeRegex(String(req.query.department))}$`, 'i');
  if (req.query.isActive !== undefined) filter.isActive = String(req.query.isActive) === 'true';
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search)), 'i');
    filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { position: rx }];
  }

  // sort=salary or sort=-salary
  let sort = { createdAt: -1 };
  if (req.query.sort) {
    const raw = String(req.query.sort);
    const field = raw.replace(/^-/, '');
    if (!SORTABLE.includes(field)) throw new AppError(400, `Cannot sort by "${field}". Allowed: ${SORTABLE.join(', ')}`);
    sort = { [field]: raw.startsWith('-') ? -1 : 1 };
  }

  const [data, total] = await Promise.all([
    Employee.find(filter).sort(sort).skip((page - 1) * limit).limit(limit),
    Employee.countDocuments(filter),
  ]);

  res.json({ success: true, data, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
});

// GET /api/employees/:id
exports.getOne = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) throw new AppError(404, 'Employee not found');
  res.json({ success: true, data: employee });
});

// PUT /api/employees/:id  (full update: all required fields must be sent)
exports.replace = asyncHandler(async (req, res) => {
  const missing = REQUIRED.filter((k) => req.body[k] === undefined);
  if (missing.length) throw new AppError(400, 'PUT requires all mandatory fields', missing.map((f) => ({ field: f, message: `${f} is required` })));

  const employee = await Employee.findById(req.params.id);
  if (!employee) throw new AppError(404, 'Employee not found');

  const body = pick(req.body);
  EDITABLE.forEach((k) => employee.set(k, body[k])); // optional fields not sent are cleared / defaulted
  await employee.save();
  res.json({ success: true, data: employee });
});

// PATCH /api/employees/:id  (partial update)
exports.update = asyncHandler(async (req, res) => {
  const body = pick(req.body);
  if (!Object.keys(body).length) throw new AppError(400, 'No valid fields to update');

  const employee = await Employee.findById(req.params.id);
  if (!employee) throw new AppError(404, 'Employee not found');

  employee.set(body);
  await employee.save();
  res.json({ success: true, data: employee });
});

// DELETE /api/employees/:id
exports.remove = asyncHandler(async (req, res) => {
  const employee = await Employee.findByIdAndDelete(req.params.id);
  if (!employee) throw new AppError(404, 'Employee not found');
  res.json({ success: true, message: 'Employee deleted', data: employee });
});
