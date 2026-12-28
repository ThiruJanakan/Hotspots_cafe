const app = require('./app');
const { ensureSchema } = require('./config/migrate');
require('dotenv').config();

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await ensureSchema();
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
