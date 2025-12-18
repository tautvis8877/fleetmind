const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /public-kiosk/:token?work_date=YYYY-MM-DD
router.get('/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const { work_date } = req.query;

    if (!token) {
      return res.status(400).json({ message: 'token is required' });
    }

    // 1) randam org + department pagal token
    const kq = await db.query(
      `
      SELECT org_id, department_id
      FROM kiosk_tokens
      WHERE token = $1
        AND active = true
      `,
      [token],
    );

    if (kq.rows.length === 0) {
      return res
        .status(404)
        .json({ message: 'Invalid or inactive kiosk token' });
    }

    const { org_id, department_id } = kq.rows[0];

    // 2) daily_assignments + driver/helper + vehicle info
    const q = `
      WITH base AS (
        SELECT
          daily_assignment_id,
          org_id,
          department_id,
          work_date,
          route_id,
          vehicle_id,
          user_id,
          role_for_day
        FROM daily_assignments
        WHERE org_id = $1
          AND department_id = $2
          AND work_date = COALESCE($3::date, CURRENT_DATE)
      ),
      grouped AS (
        SELECT
          org_id,
          department_id,
          work_date,
          route_id,
          vehicle_id,
          MAX(
            CASE
              WHEN role_for_day IN ('driver','leader','foreman')
                THEN user_id::text
              ELSE NULL
            END
          ) AS driver_id,
          MAX(
            CASE
              WHEN role_for_day IN ('assistant','helper','driver_helper')
                THEN user_id::text
              ELSE NULL
            END
          ) AS helper_id
        FROM base
        GROUP BY org_id, department_id, work_date, route_id, vehicle_id
      )
      SELECT
        grouped.work_date,
        grouped.route_id,
        grouped.vehicle_id,
        v.plate_number,
        v.internal_code,
        grouped.driver_id,
        d.first_name AS driver_first_name,
        d.last_name  AS driver_last_name,
        grouped.helper_id,
        h.first_name AS helper_first_name,
        h.last_name  AS helper_last_name
      FROM grouped
      LEFT JOIN vehicles v
        ON v.vehicle_id = grouped.vehicle_id
      LEFT JOIN users d
        ON grouped.driver_id::uuid = d.user_id
      LEFT JOIN users h
        ON grouped.helper_id::uuid = h.user_id
      ORDER BY
        grouped.route_id NULLS LAST,
        v.internal_code NULLS LAST,
        v.plate_number NULLS LAST;
    `;

    const result = await db.query(q, [org_id, department_id, work_date || null]);

    const rows = result.rows.map((r) => ({
      work_date: r.work_date,
      route_id: r.route_id,
      vehicle_id: r.vehicle_id,
      plate_number: r.plate_number,
      internal_code: r.internal_code,
      driver_id: r.driver_id,
      driver_name:
        r.driver_first_name || r.driver_last_name
          ? `${r.driver_first_name || ''} ${r.driver_last_name || ''}`.trim()
          : null,
      helper_id: r.helper_id,
      helper_name:
        r.helper_first_name || r.helper_last_name
          ? `${r.helper_first_name || ''} ${r.helper_last_name || ''}`.trim()
          : null,
    }));

    res.json(rows);
  } catch (err) {
    console.error('GET /public-kiosk/:token error:', err);
    res.status(500).json({
      message: 'Failed to load kiosk data',
      error: err.message,
    });
  }
});

module.exports = router;
