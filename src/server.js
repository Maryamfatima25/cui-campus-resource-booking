require('dotenv').config({ quiet: true });
const createApp = require('./app');

async function start() {
  const app = await createApp();
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Clinic API on http://localhost:${port}`));
}
start();