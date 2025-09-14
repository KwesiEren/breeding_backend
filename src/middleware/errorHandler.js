module.exports = (err, _req, res, _next) => {
    const status = err.status || 500;
    const code = err.code || undefined;
    const errors = err.errors || undefined;
    res.status(status).json({
        status: 'error',
        message: err.message || 'Internal Server Error',
        ...(code ? { code } : {}),
        ...(errors ? { errors } : {})
    });
};


