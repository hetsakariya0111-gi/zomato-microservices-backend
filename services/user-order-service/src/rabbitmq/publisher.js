const { getChannel, EXCHANGE } = require('./connection');

/**
 * Publish a domain event to the fanout exchange.
 * Every bound queue (restaurant, delivery, ...) receives a copy of the message.
 */
const publishEvent = (type, payload) => {
  const channel = getChannel();

  if (!channel) {
    console.warn(`[user-order-service] RabbitMQ channel not ready. Event "${type}" was not published.`);
    return false;
  }

  const message = Buffer.from(JSON.stringify({ type, ...payload }));

  const published = channel.publish(EXCHANGE, '', message, {
    persistent: true,
    contentType: 'application/json'
  });

  console.log(`[user-order-service] published "${type}" event for order ${payload.orderId}.`);
  return published;
};

module.exports = { publishEvent };
