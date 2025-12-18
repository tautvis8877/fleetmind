const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /routes?org_id=...
router.get('/', async (req, res) => {
  try {
    const { org_id } = req.query;

    if (!org_id) {
      return res.status(400).json({ message: 'org_id is required' });
    }

    const query = `
      WITH numbered AS (
        SELECT
          route_id,
          org_id,
          department_id,
          CASE
            WHEN route_code ~ '^[0-9]{2}' THEN SUBSTRING(route_code, 1, 2)::int
            ELSE NULL
          END AS route_number
        FROM routes
        WHERE org_id = $1
          AND deleted_at IS NULL
      )
      SELECT DISTINCT ON (route_number)
        route_id,
        org_id,
        department_id,
        route_number
      FROM numbered
      WHERE route_number IS NOT NULL
      ORDER BY route_number ASC, route_id ASC;
    `;

    const values = [org_id];
    const result = await db.query(query, values);

    res.json(result.rows);
  } catch (err) {
    console.error('GET /routes error:', err);
    res.status(500).json({
      message: 'Failed to fetch routes',
      error: err.message,
    });
  }
});

module.exports = router;
