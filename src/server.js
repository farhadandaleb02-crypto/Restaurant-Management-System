require('dotenv').config({ quiet: true });
const app = require('./app');
const { connectDatabase } = require('./config/database');

const port = Number(process.env.PORT || 5000);

async function start() {
  await connectDatabase();

  app.listen(port, () => {
    console.log(`Restaurant Management System running on port ${port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
