const { getChannel, EXCHANGE } = require('./connection');
const { pool } = require('../config/db');

const QUEUE = 'delivery_order_queue';

const handleOrderCreated = async (event) => {
  await pool.query(
    `INSERT INTO deliveries (order_id, user_id, restaurant_id, delivery_address)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (order_id) DO NOTHING`,
    [event.orderId, event.userId, event.restaurantId, event.deliveryAddress]
  );

  console.log(`[delivery-service] rider auto-assigned for order #${event.orderId}.`);
};

const handleOrderCancelled = async (event) => {
  const result = await pool.query(
    "UPDATE deliveries SET status = 'CANCELLED' WHERE order_id = $1",
    [event.orderId]
  );

  console.log(
    `[delivery-service] order #${event.orderId} cancelled; ${result.rowCount} delivery record(s) updated.`
  );
};

const handleEvent = async (event) => {
  switch (event.type) {
    case 'order.created':
      return handleOrderCreated(event);
    case 'order.cancelled':
      return handleOrderCancelled(event);
    default:
      console.log(`[delivery-service] received unsupported event "${event.type}".`);
      return undefined;
  }
};

const startConsumer = async () => {
  const channel = getChannel();

  if (!channel) {
    console.warn('[delivery-service] RabbitMQ channel not ready; order consumer was not started.');
    return;
  }

  await channel.assertQueue(QUEUE, { durable: true });
  await channel.bindQueue(QUEUE, EXCHANGE, '');

  channel.consume(QUEUE, async (msg) => {
    if (!msg) {
      return;
    }

    try {
      const event = JSON.parse(msg.content.toString());
      await handleEvent(event);
      channel.ack(msg);
    } catch (err) {
      console.error('[delivery-service] failed to process order event:', err.message);
      channel.nack(msg, false, false);
    }
  });

  console.log(`[delivery-service] consuming from queue "${QUEUE}" bound to "${EXCHANGE}".`);
};

module.exports = { startConsumer };
