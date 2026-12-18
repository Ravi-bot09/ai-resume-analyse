import mongoose from 'mongoose';
import config from './env.js';

mongoose.connection.on('error', () =>
  console.error('MongoDB connection failed. Check network and database configuration.'),
);
export default async function connectDB() {
  try {
    await mongoose.connect(config.mongodbUri, { maxPoolSize: 10, serverSelectionTimeoutMS: 5000 });
    console.log('MongoDB connected');
  } catch {
    console.warn('Database unavailable. Retrying in 10 seconds.');
    setTimeout(connectDB, 10000);
  }
}
