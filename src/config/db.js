const mongoose = require('mongoose');

async function connectDB() {
  const { MONGODB_URI } = process.env;

  if (!MONGODB_URI) {
    console.warn('MONGODB_URI is not configured; database connection skipped.');
    return false;
  }

  try {
    await mongoose.connect(MONGODB_URI);
    console.log('MongoDB connected successfully.');
    return true;
  } catch (error) {
    console.error(  
      'MongoDB connection failed. Check MONGODB_URI and database network access.',
      error.name
    );
    return false;
  }
}

module.exports = connectDB;
