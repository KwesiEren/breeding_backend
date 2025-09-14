const router = require('express').Router();
const { body, param, query, validationResult } = require('express-validator');
const pool = require('../../config/db');
const auth = require('../../middleware/auth');

const validate = (req, res, next) => {
    const e = validationResult(req);
    if (e.isEmpty()) return next();
    return res.status(400).json({ status: 'error', message: 'Validation failed', errors: e.array() });
};

router.use(auth);

// POST /observations
router.post('/', [
    body('subject_id').isInt({ gt: 0 }),
    body('species').isString().notEmpty(),
    body('breeding_stage').isString().notEmpty(),
    body('date_time').isISO8601(),
    body('latitude').optional().isFloat(),
    body('longitude').optional().isFloat(),
    body('habitat_type').optional().isString(),
    body('habitat_photo').optional().isString(),
    body('notes').optional().isString(),
    body('nest_type').optional().isString(),
    body('nest_height').optional().isFloat(),
    body('nest_materials').optional().isString(),
    body('nest_location').optional().isString(),
    body('nest_exposure').optional().isString(),
    body('clutch_size').optional().isInt(),
    body('egg_color').optional().isString(),
    body('egg_length').optional().isFloat(),
    body('egg_width').optional().isFloat(),
    body('chick_count').optional().isInt(),
    body('growth_stage').optional().isString(),
    body('feeding_frequency').optional().isString(),
    body('parental_behavior').optional().isString(),
    body('incubation_parent').optional().isString(),
    body('feeding_parent').optional().isString(),
    body('defensive_behavior').optional().isString(),
    body('time_on_nest').optional().isInt(),
    body('weather_conditions').optional().isString(),
    body('predators').optional().isString(),
    body('disturbance_level').optional().isString(),
], validate, async (req, res, next) => {
    const payload = req.body;
    try {
        const [[subj]] = await pool.query('SELECT id, user_id FROM subjects WHERE id = ?', [payload.subject_id]);
        if (!subj || subj.user_id !== req.user.user_id) return res.status(404).json({ status: 'error', message: 'Subject not found' });
        const [r] = await pool.query(
            `INSERT INTO observations (
                subject_id, species, latitude, longitude, habitat_type, habitat_photo, breeding_stage, notes,
                nest_type, nest_height, nest_materials, nest_location, nest_exposure, clutch_size, egg_color,
                egg_length, egg_width, chick_count, growth_stage, feeding_frequency, parental_behavior,
                incubation_parent, feeding_parent, defensive_behavior, time_on_nest, weather_conditions, predators,
                disturbance_level, date_time
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
                payload.subject_id, payload.species, payload.latitude || null, payload.longitude || null,
                payload.habitat_type || null, payload.habitat_photo || null, payload.breeding_stage, payload.notes || null,
                payload.nest_type || null, payload.nest_height || null, payload.nest_materials || null,
                payload.nest_location || null, payload.nest_exposure || null, payload.clutch_size || null,
                payload.egg_color || null, payload.egg_length || null, payload.egg_width || null, payload.chick_count || null,
                payload.growth_stage || null, payload.feeding_frequency || null, payload.parental_behavior || null,
                payload.incubation_parent || null, payload.feeding_parent || null, payload.defensive_behavior || null,
                payload.time_on_nest || null, payload.weather_conditions || null, payload.predators || null,
                payload.disturbance_level || null, payload.date_time
            ]
        );
        res.status(201).json({ status: 'success', message: 'Observation created successfully', data: { observation_id: r.insertId, subject_id: payload.subject_id, species: payload.species, breeding_stage: payload.breeding_stage, date_time: payload.date_time } });
    } catch (err) { next(err); }
});

// GET /observations (filters + pagination)
router.get('/', [
    query('subject_id').optional().isInt({ gt: 0 }),
    query('species').optional().isString(),
    query('breeding_stage').optional().isString(),
    query('start_date').optional().isISO8601(),
    query('end_date').optional().isISO8601(),
    query('page').optional().isInt({ gt: 0 }),
    query('limit').optional().isInt({ gt: 0 })
], validate, async (req, res, next) => {
    const { subject_id, species, breeding_stage, start_date, end_date } = req.query;
    const page = parseInt(req.query.page || '1', 10);
    const limit = parseInt(req.query.limit || '20', 10);
    const offset = (page - 1) * limit;
    try {
        const filters = ['s.user_id = ?'];
        const params = [req.user.user_id];
        if (subject_id) { filters.push('o.subject_id = ?'); params.push(subject_id); }
        if (species) { filters.push('o.species = ?'); params.push(species); }
        if (breeding_stage) { filters.push('o.breeding_stage = ?'); params.push(breeding_stage); }
        if (start_date) { filters.push('o.date_time >= ?'); params.push(start_date); }
        if (end_date) { filters.push('o.date_time <= ?'); params.push(end_date); }
        const where = `WHERE ${filters.join(' AND ')}`;
        const [[{ cnt }]] = await pool.query(
            `SELECT COUNT(*) AS cnt FROM observations o INNER JOIN subjects s ON s.id = o.subject_id ${where}`,
            params
        );
        const [rows] = await pool.query(
            `SELECT o.id, o.subject_id, o.species, o.breeding_stage, o.notes, o.date_time,
                    (SELECT COUNT(*) FROM media m WHERE m.observation_id = o.id) AS media_count
             FROM observations o INNER JOIN subjects s ON s.id = o.subject_id
             ${where}
             ORDER BY o.date_time DESC LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );
        res.json({ status: 'success', data: { observations: rows, pagination: { current_page: page, total_pages: Math.ceil(cnt / limit), total_items: cnt, items_per_page: limit } } });
    } catch (err) { next(err); }
});

// GET /observations/:id
router.get('/:id', [param('id').isInt({ gt: 0 })], validate, async (req, res, next) => {
    try {
        const [[o]] = await pool.query(
            `SELECT o.*, s.user_id FROM observations o INNER JOIN subjects s ON s.id = o.subject_id WHERE o.id = ?`,
            [req.params.id]
        );
        if (!o || o.user_id !== req.user.user_id) return res.status(404).json({ status: 'error', message: 'Observation not found' });
        const [media] = await pool.query(
            `SELECT id, description, file_path, file_type FROM media WHERE observation_id = ? ORDER BY created_at DESC`,
            [req.params.id]
        );
        const { user_id, ...data } = o;
        res.json({ status: 'success', data: { ...data, media } });
    } catch (err) { next(err); }
});

// PUT /observations/:id
router.put('/:id', [
    param('id').isInt({ gt: 0 })
], validate, async (req, res, next) => {
    const id = req.params.id;
    const payload = req.body;
    try {
        const [[o]] = await pool.query('SELECT o.id, s.user_id FROM observations o INNER JOIN subjects s ON s.id = o.subject_id WHERE o.id = ?', [id]);
        if (!o || o.user_id !== req.user.user_id) return res.status(404).json({ status: 'error', message: 'Observation not found' });
        // Build dynamic update
        const fields = [
            'species', 'latitude', 'longitude', 'habitat_type', 'habitat_photo', 'breeding_stage', 'notes', 'nest_type', 'nest_height', 'nest_materials', 'nest_location', 'nest_exposure', 'clutch_size', 'egg_color', 'egg_length', 'egg_width', 'chick_count', 'growth_stage', 'feeding_frequency', 'parental_behavior', 'incubation_parent', 'feeding_parent', 'defensive_behavior', 'time_on_nest', 'weather_conditions', 'predators', 'disturbance_level', 'date_time'
        ];
        const sets = [];
        const params = [];
        for (const f of fields) {
            if (payload[f] !== undefined) { sets.push(`${f} = ?`); params.push(payload[f]); }
        }
        if (sets.length > 0) {
            await pool.query(`UPDATE observations SET ${sets.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...params, id]);
        }
        res.json({ status: 'success', message: 'Observation updated successfully', data: { id: Number(id) } });
    } catch (err) { next(err); }
});

// DELETE /observations/:id
router.delete('/:id', [param('id').isInt({ gt: 0 })], validate, async (req, res, next) => {
    const id = req.params.id;
    try {
        const [[o]] = await pool.query('SELECT o.id, s.user_id FROM observations o INNER JOIN subjects s ON s.id = o.subject_id WHERE o.id = ?', [id]);
        if (!o || o.user_id !== req.user.user_id) return res.status(404).json({ status: 'error', message: 'Observation not found' });
        await pool.query('DELETE FROM observations WHERE id = ?', [id]);
        res.json({ status: 'success', message: 'Observation deleted successfully' });
    } catch (err) { next(err); }
});

module.exports = router;


