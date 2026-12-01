const { pool } = require('../config/db');
const { publishEvent } = require('../rabbitmq/publisher');

const createOrder = async (req, res) => {
  try {
    const { restaurantId, items, totalAmount, deliveryAddress } = req.body || {};

    if (
      !restaurantId ||
      !Array.isArray(items) ||
      items.length === 0 ||
      totalAmount === undefined ||
      totalAmount === null ||
      !deliveryAddress
    ) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'restaurantId, a non-empty items array, totalAmount and deliveryAddress are required.'
      });
    }

    const result = await pool.query(
      `INSERT INTO orders (user_id, restaurant_id, items, total_amount, delivery_address)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.user.id, restaurantId, JSON.stringify(items), totalAmount, deliveryAddress]
    );

    const order = result.rows[0];

    publishEvent('order.created', {
      orderId: order.id,
      userId: order.user_id,
      restaurantId: order.restaurant_id,
      items: order.items,
      totalAmount: Number(order.total_amount),
      deliveryAddress: order.delivery_address
    });

    return res.status(201).json({ order });
  } catch (err) {
    console.error('[user-order-service] createOrder failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not create the order.'
    });
  }
};

const listOrders = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
    );

    return res.status(200).json({ count: result.rows.length, orders: result.rows });
  } catch (err) {
    console.error('[user-order-service] listOrders failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not fetch the orders.'
    });
  }
};

const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Order not found.'
      });
    }

    return res.status(200).json({ order: result.rows[0] });
  } catch (err) {
    console.error('[user-order-service] getOrderById failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not fetch the order.'
    });
  }
};

const cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await pool.query(
      'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Order not found.'
      });
    }

    const order = existing.rows[0];

    if (order.status !== 'PLACED') {
      return res.status(400).json({
        error: 'Bad Request',
        message: `Only orders in PLACED status can be cancelled. Current status: ${order.status}.`
      });
    }

    const updated = await pool.query(
      "UPDATE orders SET status = 'CANCELLED' WHERE id = $1 RETURNING *",
      [id]
    );

    const cancelled = updated.rows[0];

    publishEvent('order.cancelled', {
      orderId: cancelled.id,
      userId: cancelled.user_id,
      restaurantId: cancelled.restaurant_id
    });

    return res.status(200).json({ order: cancelled });
  } catch (err) {
    console.error('[user-order-service] cancelOrder failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not cancel the order.'
    });
  }
};

module.exports = { createOrder, listOrders, getOrderById, cancelOrder };
