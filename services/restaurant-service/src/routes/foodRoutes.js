const express = require('express');
const { createFood, listFoodsByRestaurant } = require('../controllers/foodController');

// mergeParams lets this router read :restaurantId from the parent route.
const router = express.Router({ mergeParams: true });

router.post('/', createFood);
router.get('/', listFoodsByRestaurant);

module.exports = router;
