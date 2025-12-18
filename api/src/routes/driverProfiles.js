const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET /driver-profiles/:userId
// Grazina driver profilio info konkrečiam user_id
router.get('/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const result = await pool.query(
      `
      SELECT
        driver_profile_id,
        user_id,
        license_number,
        license_expires_at,
        code95_number,
        code95_expires_at,
        has_crane_permit,
        has_mechanic_permit,
        other_permissions,
        medical_check_expires_at,
        notes
      FROM driver_profiles
      WHERE user_id = $1
      LIMIT 1
      `,
      [userId]
    );

    if (result.rowCount === 0) {
      // jei profilio dar nėra – grąžinam tuščią struktūrą
      return res.json({
        driver_profile_id: null,
        user_id: userId,
        license_number: '',
        license_expires_at: null,
        code95_number: '',
        code95_expires_at: null,
        has_crane_permit: false,
        has_mechanic_permit: false,
        other_permissions: null,
        medical_check_expires_at: null,
        notes: '',
      });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching driver profile:', err);
    res.status(500).json({ message: 'Failed to fetch driver profile' });
  }
});

// PUT /driver-profiles/:userId
// Sukuria/ar atnaujina driver profilio info useriui (upsert)
router.put('/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const {
      license_number,
      license_expires_at,
      code95_number,
      code95_expires_at,
      has_crane_permit,
      has_mechanic_permit,
      other_permissions,
      medical_check_expires_at,
      notes,
    } = req.body;

    if (!license_number || !license_expires_at) {
      return res.status(400).json({
        message: 'license_number and license_expires_at are required',
      });
    }

    const result = await pool.query(
      `
      INSERT INTO driver_profiles (
        user_id,
        license_number,
        license_expires_at,
        code95_number,
        code95_expires_at,
        has_crane_permit,
        has_mechanic_permit,
        other_permissions,
        medical_check_expires_at,
        notes,
        created_at,
        updated_at
      )
      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        COALESCE($6, false),
        COALESCE($7, false),
        $8,
        $9,
        $10,
        NOW(),
        NOW()
      )
      ON CONFLICT (user_id)
      DO UPDATE SET
        license_number = EXCLUDED.license_number,
        license_expires_at = EXCLUDED.license_expires_at,
        code95_number = EXCLUDED.code95_number,
        code95_expires_at = EXCLUDED.code95_expires_at,
        has_crane_permit = EXCLUDED.has_crane_permit,
        has_mechanic_permit = EXCLUDED.has_mechanic_permit,
        other_permissions = EXCLUDED.other_permissions,
        medical_check_expires_at = EXCLUDED.medical_check_expires_at,
        notes = EXCLUDED.notes,
        updated_at = NOW()
      RETURNING
        driver_profile_id,
        user_id,
        license_number,
        license_expires_at,
        code95_number,
        code95_expires_at,
        has_crane_permit,
        has_mechanic_permit,
        other_permissions,
        medical_check_expires_at,
        notes
      `,
      [
        userId,
        license_number,
        license_expires_at,
        code95_number || null,
        code95_expires_at || null,
        has_crane_permit,
        has_mechanic_permit,
        other_permissions || null,
        medical_check_expires_at || null,
        notes || null,
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error saving driver profile:', err);
    res.status(500).json({ message: 'Failed to save driver profile' });
  }
});

module.exports = router;
