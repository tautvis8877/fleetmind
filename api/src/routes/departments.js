const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcrypt');

// GET departments by org
router.get('/', async (req, res) => {
  try {
    const { org_id } = req.query;

    if (!org_id) {
      return res.status(400).json({ message: 'org_id is required' });
    }

    const result = await pool.query(
      `
      SELECT
        department_id,
        org_id,
        name,
        code,
        is_active,
        created_at
      FROM departments
      WHERE org_id = $1
        AND deleted_at IS NULL
      ORDER BY name ASC
      `,
      [org_id]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching departments:', err);
    res.status(500).json({ message: 'Failed to fetch departments' });
  }
});

// CREATE department
router.post('/', async (req, res) => {
  try {
    const { org_id, name, code } = req.body;

    if (!org_id || !name) {
      return res.status(400).json({ message: 'org_id and name are required' });
    }

    const result = await pool.query(
      `
      INSERT INTO departments (
        department_id,
        org_id,
        name,
        code,
        is_active,
        created_at,
        updated_at
      )
      VALUES (
        gen_random_uuid(),
        $1,
        $2,
        $3,
        true,
        NOW(),
        NOW()
      )
      RETURNING
        department_id,
        org_id,
        name,
        code,
        is_active,
        created_at
      `,
      [org_id, name, code || null]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error creating department:', err);
    res.status(500).json({ message: 'Failed to create department' });
  }
});

// UPDATE department
router.put('/:department_id', async (req, res) => {
  try {
    const { department_id } = req.params;
    const { name, code, is_active } = req.body;

    const result = await pool.query(
      `
      UPDATE departments
      SET
        name = $1,
        code = $2,
        is_active = $3,
        updated_at = NOW()
      WHERE department_id = $4
      RETURNING *
      `,
      [name, code, is_active, department_id]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating department:', err);
    res.status(500).json({ message: 'Failed to update department' });
  }
});

// DELETE (soft-delete) department
router.delete('/:department_id', async (req, res) => {
  try {
    const { department_id } = req.params;

    await pool.query(
      `
      UPDATE departments
      SET
        is_active = false,
        deleted_at = NOW(),
        updated_at = NOW()
      WHERE department_id = $1
      `,
      [department_id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting department:', err);
    res.status(500).json({ message: 'Failed to delete department' });
  }
});

// GET leaders for department
router.get('/:department_id/leaders', async (req, res) => {
  try {
    const { department_id } = req.params;

    const result = await pool.query(
      `
      SELECT
        u.user_id,
        u.first_name,
        u.last_name,
        u.email,
        u.is_active,
        ud.role,
        ud.is_primary
      FROM user_departments ud
      JOIN users u ON u.user_id = ud.user_id
      WHERE ud.department_id = $1
        AND ud.role = 'leader'
        AND ud.deleted_at IS NULL
        AND u.deleted_at IS NULL
      ORDER BY u.first_name, u.last_name
      `,
      [department_id]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching department leaders:', err);
    res.status(500).json({ message: 'Failed to fetch department leaders' });
  }
});

// CREATE leader user for department (with login)
router.post('/:department_id/leaders', async (req, res) => {
  try {
    const { department_id } = req.params;
    const { first_name, last_name, email } = req.body;

    if (!first_name || !last_name || !email) {
      return res
        .status(400)
        .json({ message: 'first_name, last_name and email are required' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();

    // get org from department
    const depResult = await pool.query(
      `
      SELECT org_id
      FROM departments
      WHERE department_id = $1
        AND deleted_at IS NULL
      `,
      [department_id]
    );

    if (depResult.rowCount === 0) {
      return res.status(404).json({ message: 'Department not found' });
    }

    const orgId = depResult.rows[0].org_id;

    // generate password
    const rawPassword =
      Math.random().toString(36).slice(-8) +
      Math.random().toString(36).slice(-4);

    const passwordHash = await bcrypt.hash(rawPassword, 10);

    // check if user exists
    const existingUser = await pool.query(
      `
      SELECT user_id
      FROM users
      WHERE org_id = $1
        AND email = $2
        AND deleted_at IS NULL
      LIMIT 1
      `,
      [orgId, normalizedEmail]
    );

    let userId;

    if (existingUser.rowCount === 0) {
      const insertUser = await pool.query(
        `
        INSERT INTO users (
          user_id,
          org_id,
          first_name,
          last_name,
          email,
          password_hash,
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
          true,
          false,
          true,
          NOW(),
          NOW()
        )
        RETURNING user_id
        `,
        [orgId, first_name, last_name, normalizedEmail, passwordHash]
      );

      userId = insertUser.rows[0].user_id;
    } else {
      userId = existingUser.rows[0].user_id;

      await pool.query(
        `
        UPDATE users
        SET
          first_name = $1,
          last_name = $2,
          password_hash = $3,
          must_change_password = true,
          is_active = true,
          updated_at = NOW()
        WHERE user_id = $4
        `,
        [first_name, last_name, passwordHash, userId]
      );
    }

    // attach to department as leader
    const existingUd = await pool.query(
      `
      SELECT user_department_id
      FROM user_departments
      WHERE user_id = $1
        AND department_id = $2
        AND role = 'leader'
        AND deleted_at IS NULL
      LIMIT 1
      `,
      [userId, department_id]
    );

    if (existingUd.rowCount === 0) {
      await pool.query(
        `
        INSERT INTO user_departments (
          user_department_id,
          user_id,
          department_id,
          role,
          is_primary,
          can_assign_members,
          can_switch_departments,
          created_at,
          updated_at
        )
        VALUES (
          gen_random_uuid(),
          $1,
          $2,
          'leader',
          true,
          true,
          false,
          NOW(),
          NOW()
        )
        `,
        [userId, department_id]
      );
    }

    res.json({
      user_id: userId,
      email: normalizedEmail,
      password: rawPassword,
    });
  } catch (err) {
    console.error('Error creating department leader:', err);
    res.status(500).json({ message: 'Failed to create department leader' });
  }
});

// GET /departments/for-user/:userId
// Grazina departamentus, kuriems priskirtas konkretus useris
router.get('/for-user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const result = await pool.query(
      `
      SELECT d.department_id, d.name, d.org_id
      FROM user_departments ud
      JOIN departments d ON d.department_id = ud.department_id
      WHERE ud.user_id = $1
        AND d.deleted_at IS NULL
      ORDER BY d.name
      `,
      [userId]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching departments for user:', err);
    res.status(500).json({ message: 'Failed to fetch departments for user' });
  }
});

module.exports = router;
