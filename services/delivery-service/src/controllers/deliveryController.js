const { pool } = require('../config/db');

const VALID_STATUSES = ['ASSIGNED', 'PICKED_UP', 'ON_THE_WAY', 'DELIVERED'];

const getDeliveryByOrder = async (req, res) => {
  try {
    const { orderId } = req.params;

    const result = await pool.query(
      'SELECT * FROM deliveries WHERE order_id = $1 AND user_id = $2',
      [orderId, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Delivery not found for this order.'
      });
    }

    return res.status(200).json({ delivery: result.rows[0] });
  } catch (err) {
    console.error('[delivery-service] getDeliveryByOrder failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not fetch the delivery.'
    });
  }
};

const updateDeliveryStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body || {};

    if (!status || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: `status must be one of: ${VALID_STATUSES.join(', ')}.`
      });
    }

    const result = await pool.query(
      'UPDATE deliveries SET status = $1 WHERE order_id = $2 AND user_id = $3 RETURNING *',
      [status, orderId, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Delivery not found for this order.'
      });
    }

    return res.status(200).json({ delivery: result.rows[0] });
  } catch (err) {
    console.error('[delivery-service] updateDeliveryStatus failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not update the delivery status.'
    });
  }
};

module.exports = { getDeliveryByOrder, updateDeliveryStatus, VALID_STATUSES };
