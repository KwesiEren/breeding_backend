exports.ok = (res, data, message) => {
    res.json({ status: 'success', ...(message ? { message } : {}), data });
};

exports.created = (res, data, message) => {
    res.status(201).json({ status: 'success', ...(message ? { message } : {}), data });
};

exports.error = (res, status, message, code, errors) => {
    res.status(status).json({ status: 'error', message, ...(code ? { code } : {}), ...(errors ? { errors } : {}) });
};


