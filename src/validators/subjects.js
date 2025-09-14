const { body, param } = require('express-validator');

exports.createSubjectRules = [
    body('title').isString().trim().notEmpty(),
    body('species_id')
        .isInt.withMessage('species_id must be an integer')
        .notEmpty().withMessage('species_id is required'),
    body('location_lat').isFloat(),
    body('location_lng').isFloat(),
    body('notes').optional().isString()
];

exports.subjectIdParam = [
    param('id').isInt({ gt: 0 })
];
