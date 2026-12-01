const express = require('express');
const {
  createRestaurant,
  listRestaurants,
  getRestaurantById
} = require('../controllers/restaurantController');
const foodRoutes = require('./foodRoutes');

const router = express.Router();

router.post('/', createRestaurant);
router.get('/', listRestaurants);
router.get('/:id', getRestaurantById);

// Nested food routes: /api/restaurants/:restaurantId/foods
router.use('/:restaurantId/foods', foodRoutes);

module.exports = router;
