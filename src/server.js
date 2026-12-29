require('dotenv').config();

const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const connectDB = require('./config/db');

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
  await connectDB();

  const port = process.env.PORT || 5000;
  app.listen(port, () => {
    console.log(`Server listening on port ${port}.`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
