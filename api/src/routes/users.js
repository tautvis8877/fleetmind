const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcrypt');

// Allowed roles
const VALID_ROLES = ['driver', 'assistant', 'leader', 'admin'];

// Generate password helper
function generatePassword() {
  return (
    Math.random().toString(36).slice(-8) +
    Math.random().toString(36).slice(-4)
  );
}

// GET /users?org_id=...
router.get('/', async (req, res) => {
  try {
    const { org_id } = req.query;

    if (!org_id) {
      return res.status(400).json({ message: 'org_id is required' });
    }

    const result = await pool.query(
      `
      SELECT
        user_id,
        org_id,
        first_name,
        last_name,
        email,
        role,
        is_active,
        created_at
      FROM users
      WHERE org_id = $1
        AND deleted_at IS NULL
        AND is_super_admin = false
      ORDER BY first_name, last_name
      `,
      [org_id]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ message: 'Failed to fetch users' });
  }
});

// GET /users/:user_id
router.get('/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;

    const result = await pool.query(
      `
      SELECT
        user_id,
        org_id,
        first_name,
        last_name,
        email,
        role,
        is_active,
        created_at
      FROM users
      WHERE user_id = $1
        AND deleted_at IS NULL
      LIMIT 1
      `,
      [user_id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching user:', err);
    res.status(500).json({ message: 'Failed to fetch user' });
  }
});

// POST /users
router.post('/', async (req, res) => {
  try {
    const { org_id, first_name, last_name, email, role, is_active } = req.body;

    if (!org_id || !first_name || !last_name || !email || !role) {
      return res.status(400).json({
        message: 'org_id, first_name, last_name, email and role are required',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    // Check if user exists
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

    let userId;
    let password = null;
    let passwordHash = null;

    // Always generate a password upon creation
    password = generatePassword();
    passwordHash = await bcrypt.hash(password, 10);

    if (existing.rowCount === 0) {
      // Create new user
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
          $6,
          $7,
          false,
          true,
          NOW(),
          NOW()
        )
        RETURNING user_id
        `,
        [
          org_id,
          first_name.trim(),
          last_name.trim(),
          normalizedEmail,
          passwordHash,
          role,
          is_active ?? true,
        ]
      );

      userId = result.rows[0].user_id;
    } else {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    const user = await pool.query(
      `
      SELECT
        user_id,
        org_id,
        first_name,
        last_name,
        email,
        role,
        is_active,
        created_at
      FROM users
      WHERE user_id = $1
      `,
      [userId]
    );

    res.json({
      user: user.rows[0],
      password,
    });
  } catch (err) {
    console.error('Error creating user:', err);
    res.status(500).json({ message: 'Failed to create user' });
  }
});

// PUT /users/:user_id
router.put('/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { first_name, last_name, email, role, is_active } = req.body;

    const normalizedEmail = email?.toLowerCase().trim();

    if (role && !VALID_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    // Prevent duplicate email in same org
    if (normalizedEmail) {
      const dup = await pool.query(
        `
        SELECT user_id
        FROM users
        WHERE email = $1
          AND user_id <> $2
          AND deleted_at IS NULL
        LIMIT 1
        `,
        [normalizedEmail, user_id]
      );
      if (dup.rowCount > 0) {
        return res.status(400).json({ message: 'Email already in use' });
      }
    }

    const result = await pool.query(
      `
      UPDATE users
      SET
        first_name = COALESCE($1, first_name),
        last_name = COALESCE($2, last_name),
        email = COALESCE($3, email),
        role = COALESCE($4, role),
        is_active = COALESCE($5, is_active),
        updated_at = NOW()
      WHERE user_id = $6
      RETURNING
        user_id,
        org_id,
        first_name,
        last_name,
        email,
        role,
        is_active,
        created_at
      `,
      [
        first_name?.trim() || null,
        last_name?.trim() || null,
        normalizedEmail || null,
        role || null,
        is_active ?? null,
        user_id,
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating user:', err);
    res.status(500).json({ message: 'Failed to update user' });
  }
});

// POST /users/:user_id/generate-password
router.post('/:user_id/generate-password', async (req, res) => {
  try {
    const { user_id } = req.params;

    const password = generatePassword();
    const passwordHash = await bcrypt.hash(password, 10);

    await pool.query(
      `
      UPDATE users
      SET
        password_hash = $1,
        must_change_password = true,
        updated_at = NOW()
      WHERE user_id = $2
      `,
      [passwordHash, user_id]
    );

    res.json({ password });
  } catch (err) {
    console.error('Error generating user password:', err);
    res.status(500).json({ message: 'Failed to generate password' });
  }
});

// DELETE /users/:user_id (soft delete)
router.delete('/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;

    await pool.query(
      `
      UPDATE users
      SET
        is_active = false,
        deleted_at = NOW(),
        updated_at = NOW()
      WHERE user_id = $1
      `,
      [user_id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting user:', err);
    res.status(500).json({ message: 'Failed to delete user' });
  }
});

module.exports = router;
