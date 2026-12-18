import { config, connectDB } from './config/index.js';
import app from './app.js';
const server = app.listen(config.port, config.nodeEnv === 'production' ? '0.0.0.0' : '127.0.0.1');
server
  .once('listening', () => {
    console.log('CareerAI API listening on port', config.port);
    void connectDB();
  })
  .on('error', () => {
    console.error('Cannot open HTTP port. Check PORT.');
    process.exit(1);
  });
