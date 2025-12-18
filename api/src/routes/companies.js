const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcrypt');

// GET all companies for this org
// GET all companies for this org
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        org_id,
        name,
        slug,
        country,
        timezone,
        language,
        billing_email,
        is_active,
        created_at
      FROM organizations
      WHERE deleted_at IS NULL
      ORDER BY created_at DESC
    `);

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching companies:', err);
    res.status(500).json({ message: 'Failed to fetch companies' });
  }
});

// GET one company by ID
router.get('/:org_id', async (req, res) => {
  try {
    const { org_id } = req.params;

    const result = await pool.query(`
      SELECT *
      FROM organizations
      WHERE org_id = $1
      LIMIT 1
    `, [org_id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Company not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching company:', err);
    res.status(500).json({ message: 'Failed to fetch company' });
  }
});

// CREATE company
router.post('/', async (req, res) => {
  try {
    const {
      name,
      slug,
      country,
      timezone,
      language,
      billing_email
    } = req.body;

    const result = await pool.query(`
      INSERT INTO organizations
        (name, slug, country, timezone, language, billing_email)
      VALUES
        ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [name, slug, country, timezone, language, billing_email]);

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error creating company:', err);
    res.status(500).json({ message: 'Failed to create company' });
  }
});

// UPDATE company
router.put('/:org_id', async (req, res) => {
  try {
    const { org_id } = req.params;

    const {
      name,
      slug,
      country,
      timezone,
      language,
      billing_email,
      is_active
    } = req.body;

    const result = await pool.query(`
      UPDATE organizations SET
        name = $1,
        slug = $2,
        country = $3,
        timezone = $4,
        language = $5,
        billing_email = $6,
        is_active = $7,
        updated_at = NOW()
      WHERE org_id = $8
      RETURNING *
    `, [
      name,
      slug,
      country,
      timezone,
      language,
      billing_email,
      is_active,
      org_id
    ]);

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating company:', err);
    res.status(500).json({ message: 'Failed to update company' });
  }
});
// ruter delete
router.delete('/:org_id', async (req, res) => {
  try {
    const { org_id } = req.params;

    await pool.query(
      `
      DELETE FROM organizations
      WHERE org_id = $1
      `,
      [org_id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting organization:', err);
    res.status(500).json({ message: 'Failed to delete organization' });
  }
});
// GET: existing login user for this company (if any)
router.get('/:org_id/login-user', async (req, res) => {
  try {
    const { org_id } = req.params;

    const result = await pool.query(
      `
      SELECT
        user_id,
        email,
        is_active,
        must_change_password,
        last_login_at
      FROM users
      WHERE org_id = $1
        AND is_super_admin = false
        AND deleted_at IS NULL
      ORDER BY created_at ASC
      LIMIT 1
      `,
      [org_id]
    );

    if (result.rowCount === 0) {
      return res.json(null);
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching company login user:', err);
    res.status(500).json({ message: 'Failed to fetch company login user' });
  }
});

// POST: create / update login user for company and generate password
router.post('/:org_id/generate-login', async (req, res) => {
  try {
    const { org_id } = req.params;
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'email is required' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();

    // generate random password
    const rawPassword =
      Math.random().toString(36).slice(-8) +
      Math.random().toString(36).slice(-4);

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(rawPassword, saltRounds);

    // check if user already exists for this org + email
    const existing = await pool.query(
      `
      SELECT user_id
      FROM users
      WHERE org_id = $1
        AND email = $2
        AND deleted_at IS NULL
      LIMIT 1
      `,
      [org_id, normalizedEmail]
    );

    let userId;

    if (existing.rowCount === 0) {
      // create new user
      const insert = await pool.query(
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
          'Company',
          'Owner',
          $2,
          $3,
          true,
          false,
          true,
          NOW(),
          NOW()
        )
        RETURNING user_id
        `,
        [org_id, normalizedEmail, passwordHash]
      );

      userId = insert.rows[0].user_id;
    } else {
      // update existing user password
      userId = existing.rows[0].user_id;

      await pool.query(
        `
        UPDATE users
        SET
          password_hash = $1,
          must_change_password = true,
          is_active = true,
          updated_at = NOW()
        WHERE user_id = $2
        `,
        [passwordHash, userId]
      );
    }

    // return plain password only ONCE
    res.json({
      user_id: userId,
      email: normalizedEmail,
      password: rawPassword,
    });
  } catch (err) {
    console.error('Error generating company login:', err);
    res.status(500).json({ message: 'Failed to generate login' });
  }
});

module.exports = router;
