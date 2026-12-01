const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { createProxyMiddleware } = require('http-proxy-middleware');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

const USER_ORDER_SERVICE_URL = process.env.USER_ORDER_SERVICE_URL || 'http://localhost:5001';
const RESTAURANT_SERVICE_URL = process.env.RESTAURANT_SERVICE_URL || 'http://localhost:5002';
const DELIVERY_SERVICE_URL = process.env.DELIVERY_SERVICE_URL || 'http://localhost:5003';

// CORS only. We intentionally do NOT register express.json() here:
// the proxy must receive the raw request stream so POST bodies are forwarded
// to the upstream services without being consumed (which would hang the request).
app.use(cors());

app.get('/health', (req, res) => {
  res.status(200).json({ service: 'api-gateway', status: 'OK' });
});

const createProxy = (pathFilter, target) =>
  createProxyMiddleware({
    pathFilter,
    target,
    changeOrigin: true,
    xfwd: true,
    on: {
      error: (err, req, res) => {
        console.error(`[api-gateway] proxy error -> ${target}:`, err.message);

        if (res && !res.headersSent && typeof res.writeHead === 'function') {
          res.writeHead(502, { 'Content-Type': 'application/json' });
        }

        if (res && typeof res.end === 'function') {
          res.end(JSON.stringify({ error: 'Bad Gateway', message: 'Upstream service is unavailable.' }));
        }
      }
    }
  });

// Auth + orders live in the user-order-service.
app.use(createProxy(['/api/auth', '/api/orders'], USER_ORDER_SERVICE_URL));

// Restaurant and food endpoints live in the restaurant-service.
app.use(createProxy('/api/restaurants', RESTAURANT_SERVICE_URL));

// Delivery tracking endpoints live in the delivery-service.
app.use(createProxy('/api/deliveries', DELIVERY_SERVICE_URL));

app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `No gateway route matches ${req.method} ${req.originalUrl}`
  });
});

app.listen(PORT, () => {
  console.log(`[api-gateway] listening on http://localhost:${PORT}`);
  console.log(`[api-gateway] /api/auth, /api/orders  -> ${USER_ORDER_SERVICE_URL}`);
  console.log(`[api-gateway] /api/restaurants        -> ${RESTAURANT_SERVICE_URL}`);
  console.log(`[api-gateway] /api/deliveries         -> ${DELIVERY_SERVICE_URL}`);
});
