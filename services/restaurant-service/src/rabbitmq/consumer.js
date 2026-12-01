const { getChannel, EXCHANGE } = require('./connection');

const QUEUE = 'restaurant_order_queue';

const startConsumer = async () => {
  const channel = getChannel();

  if (!channel) {
    console.warn('[restaurant-service] RabbitMQ channel not ready; order consumer was not started.');
    return;
  }

  await channel.assertQueue(QUEUE, { durable: true });
  await channel.bindQueue(QUEUE, EXCHANGE, '');

  channel.consume(QUEUE, (msg) => {
    if (!msg) {
      return;
    }

    try {
      const event = JSON.parse(msg.content.toString());

      switch (event.type) {
        case 'order.created':
          console.log(
            `[restaurant-service] new order #${event.orderId} placed at restaurant ${event.restaurantId} ` +
              `(${event.items ? event.items.length : 0} item(s), total ${event.totalAmount}).`
          );
          break;
        case 'order.cancelled':
          console.log(`[restaurant-service] order #${event.orderId} was cancelled by user ${event.userId}.`);
          break;
        default:
          console.log(`[restaurant-service] received unsupported event "${event.type}".`);
      }

      channel.ack(msg);
    } catch (err) {
      console.error('[restaurant-service] failed to process order event:', err.message);
      channel.nack(msg, false, false);
    }
  });

  console.log(`[restaurant-service] consuming from queue "${QUEUE}" bound to "${EXCHANGE}".`);
};

module.exports = { startConsumer };
