const { body } = require('express-validator');

exports.registerRules = [
    body('name').isString().trim().notEmpty(),
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 })
];

exports.loginRules = [
    body('email').isEmail().normalizeEmail(),
    body('password').isString().notEmpty()
];
