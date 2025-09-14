const router = require('express').Router();
const { query, param, validationResult } = require('express-validator');
const pool = require('../../config/db');

const validate = (req, res, next) => {
    const e = validationResult(req);
    if (e.isEmpty()) return next();
    return res.status(400).json({ status: 'error', message: 'Validation failed', errors: e.array() });
};

router.get('/', [
    query('search').optional().isString(),
    query('page').optional().isInt({ gt: 0 }),
    query('limit').optional().isInt({ gt: 0, lt: 101 })
], validate, async (req, res, next) => {
    const search = req.query.search || '';
    const page = parseInt(req.query.page || '1', 10);
    const limit = parseInt(req.query.limit || '20', 10);
    const offset = (page - 1) * limit;
    try {
        const where = search ? `WHERE common_name LIKE ? OR scientific_name LIKE ?` : '';
        const params = search ? [`%${search}%`, `%${search}%`] : [];
        const [[{ cnt }]] = await pool.query(`SELECT COUNT(*) AS cnt FROM species ${where}`, params);
        const [rows] = await pool.query(
            `SELECT * FROM species ${where} ORDER BY common_name ASC LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );
        res.json({ status: 'success', data: rows, pagination: { current_page: page, total_pages: Math.ceil(cnt / limit), total_items: cnt, items_per_page: limit } });
    } catch (err) { next(err); }
});

router.get('/:id', [param('id').isInt({ gt: 0 })], validate, async (req, res, next) => {
    try {
        const [[sp]] = await pool.query('SELECT * FROM species WHERE species_id = ?', [req.params.id]);
        if (!sp) return res.status(404).json({ status: 'error', message: 'Species not found' });
        res.json({ status: 'success', data: sp });
    } catch (err) { next(err); }
});

module.exports = router;


