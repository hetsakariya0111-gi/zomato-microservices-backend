const express = require('express');
const auth = require('../middleware/auth');
const {
  getDeliveryByOrder,
  updateDeliveryStatus
} = require('../controllers/deliveryController');

const router = express.Router();

router.use(auth);

router.get('/order/:orderId', getDeliveryByOrder);
router.patch('/order/:orderId/status', updateDeliveryStatus);

module.exports = router;
