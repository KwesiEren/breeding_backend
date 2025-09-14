const router = require('express').Router();

router.get('/', (_req, res) => {
    res.json({ status: 'success', message: 'Bird Breeding Ecology API v1' });
});

router.use('/auth', require('./auth.routes'));
router.use('/species', require('./species.routes'));
router.use('/breeding-stages', require('./stages.routes'));
router.use('/media', require('./media.routes'));
router.use('/subjects', require('./subjects.routes'));
router.use('/observations', require('./observations.routes'));

module.exports = router;


