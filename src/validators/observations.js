const { body, param } = require('express-validator');

exports.createFirstObservationRules = [
    body('subject').exists(),
    body('subject.title').isString().notEmpty(),
    body('subject.species_name').isString().notEmpty(),
    body('subject.location_lat').isFloat(),
    body('subject.location_lng').isFloat(),
    body('subject.notes').optional().isString(),

    body('observation').exists(),
    body('observation.observation_date').isString().notEmpty(),
    body('observation.stage_id').optional({ nullable: true }).isInt(),
    body('observation.details').optional().isString(),
    body('observation.weather').optional().isString(),
    body('observation.observer_name').optional().isString(),

    body('media').optional().isArray(),
    body('media.*.media_type').isIn(['image', 'audio', 'video']),
    body('media.*.media_data').isString().notEmpty()
];

exports.createObservationRules = [
    body('subject_id').isInt({ gt: 0 }),
    body('observation').exists(),
    body('observation.observation_date').isString().notEmpty(),
    body('observation.stage_id').optional({ nullable: true }).isInt(),
    body('observation.details').optional().isString(),
    body('observation.weather').optional().isString(),
    body('observation.observer_name').optional().isString(),
    body('media').optional().isArray(),
    body('media.*.media_type').isIn(['image', 'audio', 'video']),
    body('media.*.media_data').isString().notEmpty()
];

exports.observationIdParam = [
    param('id').isInt({ gt: 0 })
];
