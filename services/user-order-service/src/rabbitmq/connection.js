const amqp = require('amqplib');

const EXCHANGE = 'order_exchange';
const RECONNECT_DELAY_MS = 5000;
const MAX_ATTEMPTS = 10;

let channel = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const connectRabbitMQ = async () => {
  const url = process.env.RABBITMQ_URL || 'amqp://localhost:5672';

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const connection = await amqp.connect(url);
      const ch = await connection.createChannel();

      await ch.assertExchange(EXCHANGE, 'fanout', { durable: true });

      connection.on('error', (err) => {
        console.error('[user-order-service] RabbitMQ connection error:', err.message);
      });

      connection.on('close', () => {
        console.warn('[user-order-service] RabbitMQ connection closed. Events will be dropped until restart.');
        channel = null;
      });

      channel = ch;
      console.log(`[user-order-service] connected to RabbitMQ; exchange "${EXCHANGE}" is ready.`);
      return channel;
    } catch (err) {
      console.error(`[user-order-service] RabbitMQ connect attempt ${attempt}/${MAX_ATTEMPTS} failed: ${err.message}`);

      if (attempt < MAX_ATTEMPTS) {
        await sleep(RECONNECT_DELAY_MS);
      }
    }
  }

  throw new Error('Could not connect to RabbitMQ after multiple attempts.');
};

const getChannel = () => channel;

module.exports = { connectRabbitMQ, getChannel, EXCHANGE };
