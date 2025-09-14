const router = require('express').Router();
const { body, param, validationResult } = require('express-validator');
const pool = require('../../config/db');
const auth = require('../../middleware/auth');

const validate = (req, res, next) => {
    const e = validationResult(req);
    if (e.isEmpty()) return next();
    return res.status(400).json({ status: 'error', message: 'Validation failed', errors: e.array() });
};

router.use(auth);

// POST /subjects
router.post('/', [
    body('name').isString().notEmpty(),
    body('observerName').isString().notEmpty(),
    body('notes').optional().isString()
], validate, async (req, res, next) => {
    const { name, observerName, notes } = req.body;
    try {
        const [r] = await pool.query(
            `INSERT INTO subjects (user_id, name, observer_name, notes) VALUES (?,?,?,?)`,
            [req.user.user_id, name, observerName, notes || null]
        );
        res.status(201).json({
            status: 'success',
            message: 'Subject created successfully',
            data: { subject_id: r.insertId, name, observerName, notes: notes || null }
        });
    } catch (err) { next(err); }
});

// GET /subjects
router.get('/', async (req, res, next) => {
    try {
        const [rows] = await pool.query(
            `SELECT s.id, s.name, s.observer_name AS observerName, s.notes, s.created_at AS createdAt,
                    COUNT(o.id) AS observationCount
             FROM subjects s
             LEFT JOIN observations o ON o.subject_id = s.id
             WHERE s.user_id = ?
             GROUP BY s.id
             ORDER BY s.created_at DESC`,
            [req.user.user_id]
        );
        res.json({ status: 'success', data: rows });
    } catch (err) { next(err); }
});

// GET /subjects/:id
router.get('/:id', [param('id').isInt({ gt: 0 })], validate, async (req, res, next) => {
    try {
        const [[s]] = await pool.query(
            `SELECT id, name, observer_name AS observerName, notes, created_at AS createdAt
             FROM subjects WHERE id = ? AND user_id = ?`,
            [req.params.id, req.user.user_id]
        );
        if (!s) return res.status(404).json({ status: 'error', message: 'Subject not found' });
        const [observations] = await pool.query(
            `SELECT id, species, breeding_stage AS breedingStage, date_time AS dateTime
             FROM observations WHERE subject_id = ? ORDER BY date_time DESC`,
            [req.params.id]
        );
        res.json({ status: 'success', data: { ...s, observations } });
    } catch (err) { next(err); }
});

// PUT /subjects/:id
router.put('/:id', [
    param('id').isInt({ gt: 0 }),
    body('name').optional().isString().notEmpty(),
    body('observerName').optional().isString().notEmpty(),
    body('notes').optional().isString()
], validate, async (req, res, next) => {
    const id = req.params.id;
    const { name, observerName, notes } = req.body;
    try {
        const [[s]] = await pool.query('SELECT id, user_id FROM subjects WHERE id = ?', [id]);
        if (!s || s.user_id !== req.user.user_id) return res.status(404).json({ status: 'error', message: 'Subject not found' });
        await pool.query(
            `UPDATE subjects SET name = COALESCE(?, name), observer_name = COALESCE(?, observer_name), notes = COALESCE(?, notes), updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [name || null, observerName || null, notes || null, id]
        );
        res.json({ status: 'success', message: 'Subject updated successfully', data: { id: Number(id) } });
    } catch (err) { next(err); }
});

// DELETE /subjects/:id
router.delete('/:id', [param('id').isInt({ gt: 0 })], validate, async (req, res, next) => {
    const id = req.params.id;
    try {
        const [[s]] = await pool.query('SELECT id, user_id FROM subjects WHERE id = ?', [id]);
        if (!s || s.user_id !== req.user.user_id) return res.status(404).json({ status: 'error', message: 'Subject not found' });
        await pool.query('DELETE FROM subjects WHERE id = ?', [id]);
        res.json({ status: 'success', message: 'Subject deleted successfully' });
    } catch (err) { next(err); }
});

module.exports = router;


