const mongoose = require('mongoose');

async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/restaurant_management';

  mongoose.set('strictQuery', false);
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

module.exports = { connectDatabase };
