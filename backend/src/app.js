const { clientOrigin } = require('./config/env');
const cors = require('cors');
const express = require('express');
const authRoutes = require('./routes/auth.routes');
const gameRoutes = require('./routes/game.routes');
const healthRoutes = require('./routes/health.routes');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors({ origin: clientOrigin }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/games', gameRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
