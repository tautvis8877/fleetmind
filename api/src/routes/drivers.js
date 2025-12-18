const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcrypt');

// GET /drivers?org_id=...&department_id=optional
router.get('/', async (req, res) => {
  try {
    const { org_id, department_id } = req.query;

    if (!org_id) {
      return res.status(400).json({ message: 'org_id is required' });
    }

    let result;

    if (department_id) {
      // Kai žinom konkretų departamentą – filtruojam tik jo driverius
      result = await pool.query(
        `
        SELECT 
          u.user_id,
          u.first_name,
          u.last_name,
          u.email,
          u.role,
          u.is_active,
          ud.department_id
        FROM users u
        JOIN user_departments ud ON ud.user_id = u.user_id
        WHERE u.org_id = $1
          AND ud.department_id = $2
          AND u.role = 'driver'
          AND u.deleted_at IS NULL
        ORDER BY u.first_name, u.last_name
        `,
        [org_id, department_id]
      );
    } else {
      // Jei departamento nežinom – rodome VISUS org'o driverius
      result = await pool.query(
        `
        SELECT 
          u.user_id,
          u.first_name,
          u.last_name,
          u.email,
          u.role,
          u.is_active,
          NULL::uuid as department_id
        FROM users u
        WHERE u.org_id = $1
          AND u.role = 'driver'
          AND u.deleted_at IS NULL
        ORDER BY u.first_name, u.last_name
        `,
        [org_id]
      );
    }

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching drivers:', err);
    res.status(500).json({ message: 'Failed to fetch drivers' });
  }
});

// Create driver
router.post('/', async (req, res) => {
  try {
    const { org_id, department_id, first_name, last_name, email } = req.body;

    if (!org_id || !department_id || !first_name || !last_name || !email) {
      return res.status(400).json({
        message: 'org_id, department_id, first_name, last_name, email are required',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if exists
    const existing = await pool.query(
      `
      SELECT user_id
      FROM users
      WHERE email = $1
        AND org_id = $2
        AND deleted_at IS NULL
      LIMIT 1
      `,
      [normalizedEmail, org_id]
    );

    if (existing.rowCount > 0) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    // Generate password
    const password =
      Math.random().toString(36).slice(-8) +
      Math.random().toString(36).slice(-4);

    const passwordHash = await bcrypt.hash(password, 10);

    // Create driver user
    const result = await pool.query(
      `
      INSERT INTO users (
        user_id,
        org_id,
        first_name,
        last_name,
        email,
        password_hash,
        role,
        is_active,
        is_super_admin,
        must_change_password,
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
        'driver',
        true,
        false,
        true,
        NOW(),
        NOW()
      )
      RETURNING user_id
      `,
      [org_id, first_name.trim(), last_name.trim(), normalizedEmail, passwordHash]
    );

    const newUserId = result.rows[0].user_id;

// Attach to department
await pool.query(
  `
  INSERT INTO user_departments (user_id, department_id, role)
  VALUES ($1, $2, 'driver')
  `,
  [newUserId, department_id]
);

    res.json({
      user_id: newUserId,
      password,
    });
  } catch (err) {
    console.error('Error creating driver:', err);
    res.status(500).json({ message: 'Failed to create driver' });
  }
});

module.exports = router;
