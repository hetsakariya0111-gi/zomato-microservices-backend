const { pool } = require('../config/db');

const createFood = async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const { name, price } = req.body || {};

    if (!name || price === undefined || price === null) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'name and price are required.'
      });
    }

    const restaurant = await pool.query('SELECT id FROM restaurants WHERE id = $1', [restaurantId]);

    if (restaurant.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Restaurant not found.'
      });
    }

    const result = await pool.query(
      `INSERT INTO foods (restaurant_id, name, price)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [restaurantId, name, price]
    );

    return res.status(201).json({ food: result.rows[0] });
  } catch (err) {
    console.error('[restaurant-service] createFood failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not create the food item.'
    });
  }
};

const listFoodsByRestaurant = async (req, res) => {
  try {
    const { restaurantId } = req.params;

    const restaurant = await pool.query('SELECT id FROM restaurants WHERE id = $1', [restaurantId]);

    if (restaurant.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Restaurant not found.'
      });
    }

    const result = await pool.query(
      'SELECT * FROM foods WHERE restaurant_id = $1 ORDER BY created_at DESC',
      [restaurantId]
    );

    return res.status(200).json({ count: result.rows.length, foods: result.rows });
  } catch (err) {
    console.error('[restaurant-service] listFoodsByRestaurant failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not fetch the food items.'
    });
  }
};

module.exports = { createFood, listFoodsByRestaurant };
