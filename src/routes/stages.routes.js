const router = require('express').Router();
const pool = require('../../config/db');

router.get('/', async (_req, res, next) => {
    try {
        const [rows] = await pool.query('SELECT stage_id AS id, stage_name AS name, description FROM breeding_stages ORDER BY stage_id ASC');
        res.json({ status: 'success', data: rows });
    } catch (err) { next(err); }
});

module.exports = router;


