const express = require('express');
const cors = require('cors');
require('dotenv').config();
const morgan = require('morgan');
const path = require('path');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');

// Legacy routes (temporary until full refactor)
const legacyAuthRoutes = require('./routes/auth.routes');
const legacySubjectsRoutes = require('./routes/subjects.routes');
const legacyObservationsRoutes = require('./routes/observations.routes');
const legacyStagesRoutes = require('./routes/stages.routes');
const legacySpeciesRoutes = require('./routes/species.routes');

// New versioned router (will be filled as we refactor)
const v1Router = require('./routes');

// Error handler (new unified one under src will replace this)
let errorHandler;
try {
    errorHandler = require('./middleware/errorHandler');
} catch (_e) {
    errorHandler = require('./middleware/errorHandler');
}

const app = express();
app.use(express.json({ limit: process.env.JSON_LIMIT || '2mb' }));
app.use(express.urlencoded({ extended: true, limit: process.env.JSON_LIMIT || '2mb' }));
app.use(cors());
app.use(morgan('dev'));

// Static for uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Docs
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// New versioned API
app.use('/api/v1', v1Router);

// Temporary legacy mounts for backward compatibility
app.use('/api/auth', legacyAuthRoutes);
app.use('/api/species', legacySpeciesRoutes);
app.use('/api/subjects', legacySubjectsRoutes);
app.use('/api/observations', legacyObservationsRoutes);
app.use('/api/breeding-stages', legacyStagesRoutes);

// final error handler
app.use(errorHandler);

module.exports = app;
