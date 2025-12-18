const express = require('express');
const router = express.Router();
const db = require('../db');

// ČIA prefikso nerašom, nes app.js jau daro:
// app.use('/daily-assignments', dailyAssignmentsRouter);

/**
 * Pagal DB schemą:
 * - daily_assignments turi user_id + role_for_day
 * - mes UI pusėje dirbam su driver_id + helper_id
 * - GET metu grupuojam pagal route_id ir mapinam:
 *   role_for_day='driver' => driver_id
 *   role_for_day='helper' => helper_id
 */

/**
 * GET /daily-assignments?org_id=...&department_id=...&work_date=YYYY-MM-DD
 */
router.get('/', async (req, res) => {
  const { org_id, department_id, work_date } = req.query;

  if (!org_id || !department_id || !work_date) {
    return res
      .status(400)
      .json({ message: 'org_id, department_id and work_date are required' });
  }

  try {
    // Paimam visas eilutes šiai dienai / org / departamentui
    const sql = `
      SELECT
        daily_assignment_id,
        org_id,
        department_id,
        work_date,
        route_id,
        user_id,
        role_for_day,
        vehicle_id
      FROM daily_assignments
      WHERE org_id = $1
        AND department_id = $2
        AND work_date = $3
      ORDER BY daily_assignment_id ASC
    `;

    const { rows } = await db.query(sql, [org_id, department_id, work_date]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({ message: 'No assignments for this date' });
    }

    // Grupavimas į "vieną eilutę per maršrutą" UI’ui:
    const map = new Map(); // key: route_id||'no-route-<n>', value: { id, route_id, driver_id, helper_id, vehicle_id }

    let noRouteCounter = 1;

    for (const r of rows) {
      let key = r.route_id;
      if (!key) {
        key = `no-route-${noRouteCounter++}`;
      }

      if (!map.has(key)) {
        map.set(key, {
          id: key, // UI naudotinas ID
          route_id: r.route_id,
          driver_id: null,
          helper_id: null,
          vehicle_id: r.vehicle_id || null,
        });
      }

      const item = map.get(key);

      // jei vehicle_id toje groupėje dar tuščias, paimam iš šitos eilutės
      if (!item.vehicle_id && r.vehicle_id) {
        item.vehicle_id = r.vehicle_id;
      }

      if (r.role_for_day === 'driver') {
        item.driver_id = r.user_id;
      } else if (r.role_for_day === 'helper') {
        item.helper_id = r.user_id;
      }
    }

    const result = Array.from(map.values());
    return res.json(result);
  } catch (err) {
    console.error('Failed to fetch daily assignments:', err);
    return res
      .status(500)
      .json({ message: 'Failed to fetch assignments', error: String(err) });
  }
});

/**
 * POST /daily-assignments
 * body: { org_id, department_id, work_date, rows: [ { route_id, driver_id, helper_id, vehicle_id } ] }
 *
 * Logika:
 * - Pirma ištrinam visas eilutes šiai dienai/org/dept
 * - Tada kiekvienai UI eilutei sukuriam 0–2 naujas DB eilutes:
 *   - jei yra driver_id  => user_id=driver_id, role_for_day='driver'
 *   - jei yra helper_id  => user_id=helper_id, role_for_day='helper'
 * - vehicle_id ir route_id dedam į abi eilutes (jei yra)
 * - shift_type fiksuojam 'day', status paliekam default (`planned`)
 */
router.post('/', async (req, res) => {
  const { org_id, department_id, work_date, rows } = req.body;

  if (!org_id || !department_id || !work_date) {
    return res
      .status(400)
      .json({ message: 'org_id, department_id and work_date are required' });
  }

  if (!Array.isArray(rows)) {
    return res.status(400).json({ message: 'rows must be an array' });
  }

  try {
    // 1) Ištrinam visas tos dienos eilutes šiai org + dept
    await db.query(
      `
      DELETE FROM daily_assignments
      WHERE org_id = $1
        AND department_id = $2
        AND work_date = $3
    `,
      [org_id, department_id, work_date],
    );

    // 2) Įrašom naujas eilutes
    const insertSql = `
      INSERT INTO daily_assignments (
        org_id,
        department_id,
        work_date,
        user_id,
        role_for_day,
        vehicle_id,
        route_id,
        shift_type
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING
        daily_assignment_id,
        org_id,
        department_id,
        work_date,
        user_id,
        role_for_day,
        vehicle_id,
        route_id
    `;

    const resultRows = [];

    for (const row of rows) {
      const routeId = row.route_id || null;
      const vehicleId = row.vehicle_id || null;

      // Driver
      if (row.driver_id) {
        const paramsDriver = [
          org_id,
          department_id,
          work_date,
          row.driver_id, // user_id
          'driver', // role_for_day
          vehicleId,
          routeId,
          'day', // shift_type – kol kas fiksuojam 'day'
        ];

        const { rows: insertedDriver } = await db.query(
          insertSql,
          paramsDriver,
        );
        resultRows.push(insertedDriver[0]);
      }

      // Helper
      if (row.helper_id) {
        const paramsHelper = [
          org_id,
          department_id,
          work_date,
          row.helper_id, // user_id
          'helper', // role_for_day
          vehicleId,
          routeId,
          'day',
        ];

        const { rows: insertedHelper } = await db.query(
          insertSql,
          paramsHelper,
        );
        resultRows.push(insertedHelper[0]);
      }
    }

    return res.json(resultRows);
  } catch (err) {
    console.error('Failed to save daily assignments:', err);
    return res
      .status(500)
      .json({ message: 'Failed to save assignments', error: String(err) });
  }
});

module.exports = router;
