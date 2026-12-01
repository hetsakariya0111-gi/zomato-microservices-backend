const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const { initDb } = require('./config/db');
const { connectRabbitMQ } = require('./rabbitmq/connection');
const { startConsumer } = require('./rabbitmq/consumer');
const deliveryRoutes = require('./routes/deliveryRoutes');

const app = express();
const PORT = process.env.PORT || 5003;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ service: 'delivery-service', status: 'OK' });
});

app.use('/api/deliveries', deliveryRoutes);

app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} not found.`
  });
});

app.use((err, req, res, next) => {
  console.error('[delivery-service] unhandled error:', err.message);
  res.status(500).json({ error: 'Internal Server Error', message: 'Something went wrong.' });
});

const start = async () => {
  try {
    await initDb();
  } catch (err) {
    console.error(
      `[delivery-service] could not connect to PostgreSQL database "${process.env.DB_NAME}". ` +
        'Make sure the database exists and DB_PASSWORD is correct in .env.'
    );
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`[delivery-service] listening on http://localhost:${PORT}`);
  });

  try {
    await connectRabbitMQ();
    await startConsumer();
  } catch (err) {
    console.error('[delivery-service] RabbitMQ is unavailable:', err.message);
  }
};

start();
