const express = require('express');
const router = express.Router();
const pool = require('../db');

// Helperis – randam route_id pagal org_id ir route_code
async function findRouteId(orgId, routeCode) {
  const res = await pool.query(
    `
    SELECT route_id
    FROM routes
    WHERE org_id = $1
      AND route_code = $2
      AND deleted_at IS NULL
    ORDER BY route_date DESC
    LIMIT 1
    `,
    [orgId, routeCode]
  );
  if (res.rowCount === 0) {
    return null;
  }
  return res.rows[0].route_id;
}

// Helperis – jeigu nerandam route, sukuriam naują
async function ensureRoute(orgId, departmentId, routeCode) {
  let routeId = await findRouteId(orgId, routeCode);
  if (routeId) return routeId;

  if (!departmentId) {
    throw new Error('Missing department_id to create route');
  }

  const name = `Route ${routeCode}`;
  const executionCode = `${routeCode}-${new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, '')}`;

  const insertRes = await pool.query(
    `
    INSERT INTO routes (
      route_id,
      org_id,
      department_id,
      vehicle_id,
      project_id,
      route_date,
      name,
      route_code,
      execution_code,
      route_type,
      status,
      created_at,
      updated_at
    )
    VALUES (
      gen_random_uuid(),
      $1,
      $2,
      NULL,
      NULL,
      CURRENT_DATE,
      $3,
      $4,
      $5,
      'municipal_waste',
      'planned',
      NOW(),
      NOW()
    )
    RETURNING route_id
    `,
    [orgId, departmentId, name, routeCode, executionCode]
  );

  return insertRes.rows[0].route_id;
}

// GET /route-points?org_id=...&route_code=0101
router.get('/', async (req, res) => {
  try {
    const { org_id, route_code } = req.query;

    if (!org_id || !route_code) {
      return res.status(400).json({ message: 'org_id and route_code are required' });
    }

    const routeId = await findRouteId(org_id, route_code);
    if (!routeId) {
      // jei dar nėra bazinio maršruto – tiesiog tuščias sąrašas
      return res.json([]);
    }

    const pointsRes = await pool.query(
      `
      SELECT
        route_point_id,
        route_id,
        org_id,
        external_code,
        address,
        latitude,
        longitude,
        matavfall,
        restavfall,
        papir,
        glass,
        hageavfall,
        status,
        planned_time,
        estimated_duration_minutes
      FROM route_points
      WHERE route_id = $1
        AND deleted_at IS NULL
      ORDER BY route_point_id
      `,
      [routeId]
    );

    const formatted = pointsRes.rows.map((row) => ({
      id: row.route_point_id,
      route_id: row.route_id,
      org_id: row.org_id,
      external_code: row.external_code,
      address: row.address,
      latitude: row.latitude,
      longitude: row.longitude,
      matavfall: row.matavfall || false,
      restavfall: row.restavfall || false,
      papir: row.papir || false,
      glass: row.glass || false,
      hageavfall: row.hageavfall || false,
      status: row.status,
      planned_time: row.planned_time,
      estimated_duration_minutes: row.estimated_duration_minutes,
    }));

    res.json(formatted);
  } catch (err) {
    console.error('Error fetching route points:', err);
    res.status(500).json({ message: 'Failed to fetch route points' });
  }
});

// POST /route-points – create/update
// body: { org_id, route_code, department_id, route_point_id?, ... }
router.post('/', async (req, res) => {
  try {
    const {
      org_id,
      route_code,
      department_id,
      route_point_id,
      external_code,
      address,
      latitude,
      longitude,
      matavfall,
      restavfall,
      papir,
      glass,
      hageavfall,
    } = req.body;

    if (!org_id || !route_code) {
      return res.status(400).json({ message: 'org_id and route_code are required' });
    }

    // Čia magija: jei route nėra – sukuriam automatiškai
    const routeId = await ensureRoute(org_id, department_id, route_code);

    // normalizuojam koordinatės
    const lat =
      latitude === '' || latitude === null || latitude === undefined
        ? null
        : Number(latitude);
    const lng =
      longitude === '' || longitude === null || longitude === undefined
        ? null
        : Number(longitude);

    const matB = !!matavfall;
    const restB = !!restavfall;
    const papirB = !!papir;
    const glassB = !!glass;
    const hageB = !!hageavfall;

    if (route_point_id) {
      // UPDATE
      const updateRes = await pool.query(
        `
        UPDATE route_points
        SET
          external_code = $1,
          address = $2,
          latitude = $3,
          longitude = $4,
          matavfall = $5,
          restavfall = $6,
          papir = $7,
          glass = $8,
          hageavfall = $9,
          updated_at = NOW()
        WHERE route_point_id = $10
          AND org_id = $11
          AND deleted_at IS NULL
        RETURNING
          route_point_id,
          route_id,
          org_id,
          external_code,
          address,
          latitude,
          longitude,
          matavfall,
          restavfall,
          papir,
          glass,
          hageavfall,
          status,
          planned_time,
          estimated_duration_minutes
        `,
        [
          external_code || null,
          address || null,
          lat,
          lng,
          matB,
          restB,
          papirB,
          glassB,
          hageB,
          route_point_id,
          org_id,
        ]
      );

      if (updateRes.rowCount === 0) {
        return res.status(404).json({ message: 'Route point not found' });
      }

      const row = updateRes.rows[0];
      return res.json({
        id: row.route_point_id,
        route_id: row.route_id,
        org_id: row.org_id,
        external_code: row.external_code,
        address: row.address,
        latitude: row.latitude,
        longitude: row.longitude,
        matavfall: row.matavfall || false,
        restavfall: row.restavfall || false,
        papir: row.papir || false,
        glass: row.glass || false,
        hageavfall: row.hageavfall || false,
        status: row.status,
        planned_time: row.planned_time,
        estimated_duration_minutes: row.estimated_duration_minutes,
      });
    } else {
      // INSERT
      const insertRes = await pool.query(
        `
        INSERT INTO route_points (
          route_point_id,
          route_id,
          org_id,
          external_code,
          address,
          latitude,
          longitude,
          matavfall,
          restavfall,
          papir,
          glass,
          hageavfall,
          status,
          created_at,
          updated_at
        )
        VALUES (
          gen_random_uuid(),
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          $8,
          $9,
          $10,
          $11,
          'planned',
          NOW(),
          NOW()
        )
        RETURNING
          route_point_id,
          route_id,
          org_id,
          external_code,
          address,
          latitude,
          longitude,
          matavfall,
          restavfall,
          papir,
          glass,
          hageavfall,
          status,
          planned_time,
          estimated_duration_minutes
        `,
        [
          routeId,
          org_id,
          external_code || null,
          address || null,
          lat,
          lng,
          matB,
          restB,
          papirB,
          glassB,
          hageB,
        ]
      );

      const row = insertRes.rows[0];
      return res.json({
        id: row.route_point_id,
        route_id: row.route_id,
        org_id: row.org_id,
        external_code: row.external_code,
        address: row.address,
        latitude: row.latitude,
        longitude: row.longitude,
        matavfall: row.matavfall || false,
        restavfall: row.restavfall || false,
        papir: row.papir || false,
        glass: row.glass || false,
        hageavfall: row.hageavfall || false,
        status: row.status,
        planned_time: row.planned_time,
        estimated_duration_minutes: row.estimated_duration_minutes,
      });
    }
  } catch (err) {
    console.error('Error saving route point:', err);
    res.status(500).json({ message: err.message || 'Failed to save route point' });
  }
});

// DELETE /route-points/:id – soft delete
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query(
      `
      UPDATE route_points
      SET deleted_at = NOW(), updated_at = NOW()
      WHERE route_point_id = $1
      `,
      [id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting route point:', err);
    res.status(500).json({ message: 'Failed to delete route point' });
  }
});

module.exports = router;
