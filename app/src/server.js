const fs = require('fs');
const express = require('express');
const { Pool } = require('pg');
const { createClient } = require('redis');

// En prod le mot de passe vient d'un secret Docker (fichier), en dev du .env
const password = process.env.DB_PASSWORD_FILE
  ? fs.readFileSync(process.env.DB_PASSWORD_FILE, 'utf8').trim()
  : process.env.DB_PASSWORD;

const db = new Pool({
  host: 'db',
  user: process.env.DB_USER,
  database: process.env.DB_NAME,
  password,
});
const cache = createClient({ url: 'redis://cache:6379' });

const app = express();

app.get('/', (req, res) => {
  res.send('<h1>NovaCart</h1><a href="/health">/health</a> <a href="/visits">/visits</a>');
});

// Répond 500 si la base ou le cache ne répond pas
app.get('/health', async (req, res) => {
  await db.query('SELECT 1');
  await cache.ping();
  res.json({ status: 'ok' });
});

// Écrit puis lit dans la base et dans le cache
app.get('/visits', async (req, res) => {
  await db.query('INSERT INTO visits DEFAULT VALUES');
  const { rows } = await db.query('SELECT count(*)::int AS total FROM visits');
  const depuisDemarrageCache = await cache.incr('visits');
  res.json({ base: rows[0].total, cache: depuisDemarrageCache });
});

async function start() {
  await cache.connect();
  await db.query('CREATE TABLE IF NOT EXISTS visits (id SERIAL PRIMARY KEY, date TIMESTAMP DEFAULT now())');
  app.listen(3000, () => console.log('NovaCart écoute sur le port 3000'));
}

start();
