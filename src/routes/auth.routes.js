const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../../config/db');

const validate = (req, res, next) => {
    const e = validationResult(req);
    if (e.isEmpty()) return next();
    return res.status(400).json({ status: 'error', message: 'Validation failed', errors: e.array() });
};

router.post('/register', [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('firstName').isString().notEmpty(),
    body('lastName').isString().notEmpty()
], validate, async (req, res, next) => {
    const { email, password, firstName, lastName } = req.body;
    try {
        const [[existing]] = await pool.query('SELECT user_id FROM users WHERE email = ?', [email]);
        if (existing) return res.status(409).json({ status: 'error', message: 'Email already registered', code: 'DUPLICATE_EMAIL' });

        const password_hash = await bcrypt.hash(password, 10);
        const fullName = `${firstName} ${lastName}`;
        const [r] = await pool.query(
            'INSERT INTO users (name, email, password_hash) VALUES (?,?,?)',
            [fullName, email, password_hash]
        );

        const token = jwt.sign(
            { user_id: r.insertId, email, name: fullName },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        res.status(201).json({
            status: 'success',
            message: 'User registered successfully',
            data: {
                user: { id: r.insertId, email, firstName, lastName },
                token
            }
        });
    } catch (err) { next(err); }
});

router.post('/login', [
    body('email').isEmail().normalizeEmail(),
    body('password').isString().notEmpty()
], validate, async (req, res, next) => {
    const { email, password } = req.body;
    try {
        const [[user]] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
        if (!user) return res.status(401).json({ status: 'error', message: 'Invalid credentials', code: 'INVALID_CREDENTIALS' });
        const ok = await bcrypt.compare(password, user.password_hash);
        if (!ok) return res.status(401).json({ status: 'error', message: 'Invalid credentials', code: 'INVALID_CREDENTIALS' });
        const token = jwt.sign(
            { user_id: user.user_id, email: user.email, name: user.name },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );
        const nameParts = String(user.name || '').split(' ');
        const firstName = nameParts.shift() || '';
        const lastName = nameParts.join(' ') || '';
        res.json({ status: 'success', message: 'Login successful', data: { user: { id: user.user_id, email: user.email, firstName, lastName }, token } });
    } catch (err) { next(err); }
});

module.exports = router;


