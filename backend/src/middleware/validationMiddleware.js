const { validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  res.status(400);
  return next(new Error(errors.array()[0].msg));
};

module.exports = { validate };
