const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

// Bendra helper funkcija gauti JWT secretą (su fallback)
function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim() !== '') {
    return process.env.JWT_SECRET.trim();
  }
  return 'fleetmind-dev-secret-CHANGE-ME';
}

// POST /auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();

    const result = await pool.query(
      `
      SELECT
        user_id,
        org_id,
        first_name,
        last_name,
        email,
        password_hash,
        is_super_admin,
        is_active,
        must_change_password
      FROM users
      WHERE email = $1
        AND deleted_at IS NULL
      LIMIT 1
      `,
      [normalizedEmail]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(403).json({ message: 'User is not active' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const payload = {
      sub: user.user_id,
      org_id: user.org_id,
      email: user.email,
      is_super_admin: user.is_super_admin,
    };

    const secret = getJwtSecret();

    const accessToken = jwt.sign(payload, secret, {
      expiresIn: '4h',
    });

    res.json({
      accessToken,
      user: {
        user_id: user.user_id,
        org_id: user.org_id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        is_super_admin: user.is_super_admin,
        must_change_password: user.must_change_password,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// POST /auth/change-password
router.post('/change-password', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'] || req.headers['Authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Missing or invalid Authorization header' });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const secret = getJwtSecret();

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }

    const userId = decoded.sub;
    if (!userId) {
      return res.status(400).json({ message: 'Token missing user id' });
    }

    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      return res
        .status(400)
        .json({ message: 'current_password and new_password are required' });
    }

    if (String(new_password).length < 8) {
      return res
        .status(400)
        .json({ message: 'New password must be at least 8 characters' });
    }

    const userResult = await pool.query(
      `
      SELECT
        user_id,
        password_hash
      FROM users
      WHERE user_id = $1
        AND deleted_at IS NULL
      LIMIT 1
      `,
      [userId]
    );

    if (userResult.rowCount === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = userResult.rows[0];

    const validCurrent = await bcrypt.compare(
      current_password,
      user.password_hash
    );
    if (!validCurrent) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    const newHash = await bcrypt.hash(String(new_password), 10);

    await pool.query(
      `
      UPDATE users
      SET
        password_hash = $1,
        must_change_password = false,
        updated_at = NOW()
      WHERE user_id = $2
      `,
      [newHash, userId]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ message: 'Failed to change password' });
  }
});

// POST /auth/change-email
router.post('/change-email', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'] || req.headers['Authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Missing or invalid Authorization header' });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const secret = getJwtSecret();

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }

    const userId = decoded.sub;
    if (!userId) {
      return res.status(400).json({ message: 'Token missing user id' });
    }

    const { current_password, new_email } = req.body;

    if (!current_password || !new_email) {
      return res
        .status(400)
        .json({ message: 'current_password and new_email are required' });
    }

    const normalizedEmail = String(new_email).toLowerCase().trim();
    if (!normalizedEmail.includes('@') || normalizedEmail.length < 5) {
      return res.status(400).json({ message: 'Invalid email address' });
    }

    // pasiimam user'į
    const userResult = await pool.query(
      `
      SELECT
        user_id,
        email,
        password_hash
      FROM users
      WHERE user_id = $1
        AND deleted_at IS NULL
      LIMIT 1
      `,
      [userId]
    );

    if (userResult.rowCount === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = userResult.rows[0];

    // patikrinam dabartinį slaptažodį
    const validCurrent = await bcrypt.compare(
      current_password,
      user.password_hash
    );
    if (!validCurrent) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    // patikrinam, kad naujas email neužimtas
    const existingEmail = await pool.query(
      `
      SELECT user_id
      FROM users
      WHERE email = $1
        AND deleted_at IS NULL
        AND user_id <> $2
      LIMIT 1
      `,
      [normalizedEmail, userId]
    );

    if (existingEmail.rowCount > 0) {
      return res.status(400).json({ message: 'Email is already in use' });
    }

    // atnaujinam email
    await pool.query(
      `
      UPDATE users
      SET
        email = $1,
        updated_at = NOW()
      WHERE user_id = $2
      `,
      [normalizedEmail, userId]
    );

    res.json({
      success: true,
      email: normalizedEmail,
    });
  } catch (err) {
    console.error('Change email error:', err);
    res.status(500).json({ message: 'Failed to change email' });
  }
});

module.exports = router;
