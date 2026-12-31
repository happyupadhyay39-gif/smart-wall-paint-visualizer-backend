require('dotenv').config();

const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const projectRoutes = require('./routes/projectRoutes');
const { protect } = require('./middleware/authMiddleware');
const { adminOnly } = require('./middleware/roleMiddleware');

const app = express();
const clientOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: clientOrigins.length > 0 ? clientOrigins : '*',
  })
);
app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Smart Wall Paint Visualizer API',
  });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Smart Wall Paint Visualizer API is running',
    status: 'healthy',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);

app.get('/api/test-protected', protect, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Protected route accessed successfully.',
    user: req.user,
  });
});

app.get('/api/test-admin', protect, adminOnly, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Admin route accessed successfully.',
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

app.use((error, req, res, next) => {
  const statusCode = error.statusCode || error.status || 500;
  const message = statusCode >= 500 ? 'Internal server error' : error.message;

  if (statusCode >= 500) {
    console.error('Request failed:', error.name);
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
});

async function startServer() {
  const isConnected = await connectDB();

  if (!isConnected) {
    console.error('Server startup aborted because database connection failed.');
    process.exit(1);
  }

  const port = process.env.PORT || 5000;

  app.listen(port, () => {
    console.log(`Server listening on port ${port}.`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
