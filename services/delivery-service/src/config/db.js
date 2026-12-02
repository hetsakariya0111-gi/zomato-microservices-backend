const { Pool } = require('pg');
require('dotenv').config();

const isLocal = (process.env.DB_HOST || 'localhost') === 'localhost';

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'zomato_deliveries',
  password: process.env.DB_PASSWORD || 'postgres',
  port: Number(process.env.DB_PORT) || 5432,
  ssl: isLocal ? false : { rejectUnauthorized: false }
});

pool.on('error', (err) => {
  console.error('[delivery-service] unexpected PostgreSQL pool error:', err.message);
});

const initDb = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS deliveries (
        id SERIAL PRIMARY KEY,
        order_id INTEGER UNIQUE NOT NULL,
        user_id INTEGER NOT NULL,
        restaurant_id VARCHAR(100) NOT NULL,
        delivery_address TEXT NOT NULL,
        rider_name VARCHAR(100) DEFAULT 'Ramesh Kumar',
        rider_phone VARCHAR(20) DEFAULT '+91-9876543210',
        status VARCHAR(30) DEFAULT 'ASSIGNED',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('[delivery-service] database table "deliveries" is ready.');
  } catch (err) {
    console.error('[delivery-service] failed to initialise database tables:', err.message);
    throw err;
  }
};

module.exports = { pool, initDb };
