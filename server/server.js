require('dotenv').config();
if (!process.env.JWT_SECRET || !process.env.MONGO_URI) {
  console.error('Missing JWT_SECRET or MONGO_URI. Copy .env.example to .env and fill it in.');
  process.exit(1);
}
const connectDB = require('./config/db');
const app = require('./app');
const jobs = require('./utils/jobs');

const PORT = process.env.PORT || 5000;
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`API running on http://localhost:${PORT}`);
    jobs.start();
  });
}).catch(() => {
  console.error('API not started because MongoDB is unavailable.');
  process.exitCode = 1;
});
