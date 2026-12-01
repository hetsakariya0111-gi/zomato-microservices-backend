const { pool } = require('../config/db');

const createRestaurant = async (req, res) => {
  try {
    const { name, address } = req.body || {};

    if (!name || !address) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'name and address are required.'
      });
    }

    const result = await pool.query(
      `INSERT INTO restaurants (name, address)
       VALUES ($1, $2)
       RETURNING *`,
      [name, address]
    );

    return res.status(201).json({ restaurant: result.rows[0] });
  } catch (err) {
    console.error('[restaurant-service] createRestaurant failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not create the restaurant.'
    });
  }
};

const listRestaurants = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM restaurants ORDER BY created_at DESC');

    return res.status(200).json({ count: result.rows.length, restaurants: result.rows });
  } catch (err) {
    console.error('[restaurant-service] listRestaurants failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not fetch the restaurants.'
    });
  }
};

const getRestaurantById = async (req, res) => {
  try {
    const { id } = req.params;

    const restaurantResult = await pool.query('SELECT * FROM restaurants WHERE id = $1', [id]);

    if (restaurantResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Restaurant not found.'
      });
    }

    const foodsResult = await pool.query(
      'SELECT * FROM foods WHERE restaurant_id = $1 ORDER BY created_at DESC',
      [id]
    );

    return res.status(200).json({
      restaurant: restaurantResult.rows[0],
      foods: foodsResult.rows
    });
  } catch (err) {
    console.error('[restaurant-service] getRestaurantById failed:', err.message);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Could not fetch the restaurant.'
    });
  }
};

module.exports = { createRestaurant, listRestaurants, getRestaurantById };
