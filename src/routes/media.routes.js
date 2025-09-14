const router = require('express').Router();
const { body, param, validationResult } = require('express-validator');
const auth = require('../../middleware/auth');
const pool = require('../../config/db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const validate = (req, res, next) => {
    const e = validationResult(req);
    if (e.isEmpty()) return next();
    return res.status(400).json({ status: 'error', message: 'Validation failed', errors: e.array() });
};

const storage = multer.diskStorage({
    destination: function (_req, _file, cb) {
        const dir = path.join(__dirname, '..', '..', 'uploads', 'media');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: function (_req, file, cb) {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, unique + path.extname(file.originalname));
    }
});
const upload = multer({ storage });

router.post('/', auth, upload.single('file'), [
    body('observation_id').isInt({ gt: 0 }),
    body('description').optional().isString(),
    body('file_type').isIn(['image', 'audio', 'video'])
], validate, async (req, res, next) => {
    try {
        const file = req.file;
        if (!file) return res.status(400).json({ status: 'error', message: 'File is required' });

        // ownership via subject
        const [[owner]] = await pool.query(
            `SELECT s.user_id FROM observations o INNER JOIN subjects s ON s.subject_id = o.subject_id WHERE o.observation_id = ?`,
            [req.body.observation_id]
        );
        if (!owner || owner.user_id !== req.user.user_id) return res.status(404).json({ status: 'error', message: 'Observation not found' });

        const relative = path.posix.join('/uploads/media', file.filename);
        const [r] = await pool.query(
            `INSERT INTO media (observation_id, description, file_path, file_type, file_size, mime_type)
             VALUES (?,?,?,?,?,?)`,
            [req.body.observation_id, req.body.description || null, relative, req.body.file_type, file.size, file.mimetype]
        );
        res.status(201).json({ status: 'success', message: 'Media uploaded successfully', data: { media_id: r.insertId, observation_id: Number(req.body.observation_id), description: req.body.description || null, file_path: relative, file_type: req.body.file_type, file_size: file.size, mime_type: file.mimetype } });
    } catch (err) { next(err); }
});

router.get('/:id', auth, [param('id').isInt({ gt: 0 })], validate, async (req, res, next) => {
    try {
        const [[m]] = await pool.query(
            `SELECT m.*, s.user_id FROM media m 
             INNER JOIN observations o ON o.observation_id = m.observation_id
             INNER JOIN subjects s ON s.subject_id = o.subject_id
             WHERE m.id = ?`,
            [req.params.id]
        );
        if (!m || m.user_id !== req.user.user_id) return res.status(404).json({ status: 'error', message: 'Media not found' });
        const { user_id, ...rest } = m;
        res.json({ status: 'success', data: rest });
    } catch (err) { next(err); }
});

router.get('/:id/download', auth, [param('id').isInt({ gt: 0 })], validate, async (req, res, next) => {
    try {
        const [[m]] = await pool.query(
            `SELECT m.*, s.user_id FROM media m 
             INNER JOIN observations o ON o.observation_id = m.observation_id
             INNER JOIN subjects s ON s.subject_id = o.subject_id
             WHERE m.id = ?`,
            [req.params.id]
        );
        if (!m || m.user_id !== req.user.user_id) return res.status(404).json({ status: 'error', message: 'Media not found' });
        const abs = path.join(__dirname, '..', '..', m.file_path);
        if (!fs.existsSync(abs)) return res.status(404).json({ status: 'error', message: 'File not found' });
        res.download(abs);
    } catch (err) { next(err); }
});

router.delete('/:id', auth, [param('id').isInt({ gt: 0 })], validate, async (req, res, next) => {
    try {
        const conn = await pool.getConnection();
        try {
            const [[m]] = await conn.query(
                `SELECT m.*, s.user_id FROM media m 
                 INNER JOIN observations o ON o.observation_id = m.observation_id
                 INNER JOIN subjects s ON s.subject_id = o.subject_id
                 WHERE m.id = ?`,
                [req.params.id]
            );
            if (!m || m.user_id !== req.user.user_id) return res.status(404).json({ status: 'error', message: 'Media not found' });
            await conn.query('DELETE FROM media WHERE id = ?', [req.params.id]);
            const abs = path.join(__dirname, '..', '..', m.file_path);
            if (fs.existsSync(abs)) fs.unlinkSync(abs);
            res.json({ status: 'success', message: 'Media deleted successfully' });
        } finally {
            conn.release();
        }
    } catch (err) { next(err); }
});

module.exports = router;


