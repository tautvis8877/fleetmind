const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET /vehicles?org_id=...&department_id=optional
router.get('/', async (req, res) => {
  try {
    const { org_id, department_id } = req.query;

    if (!org_id) {
      return res.status(400).json({ message: 'org_id is required' });
    }

    let result;
    if (department_id) {
      result = await pool.query(
        `
        SELECT
          vehicle_id,
          org_id,
          primary_department_id,
          internal_code,
          plate_number,
          vin,
          vehicle_type,
          brand,
          model,
          year,
          fuel_type,
          odometer_km,
          max_load_kg,
          status,
          is_available_for_planning,
          created_at,
          updated_at
        FROM vehicles
        WHERE org_id = $1
          AND primary_department_id = $2
          AND deleted_at IS NULL
        ORDER BY internal_code, plate_number
        `,
        [org_id, department_id]
      );
    } else {
      result = await pool.query(
        `
        SELECT
          vehicle_id,
          org_id,
          primary_department_id,
          internal_code,
          plate_number,
          vin,
          vehicle_type,
          brand,
          model,
          year,
          fuel_type,
          odometer_km,
          max_load_kg,
          status,
          is_available_for_planning,
          created_at,
          updated_at
        FROM vehicles
        WHERE org_id = $1
          AND deleted_at IS NULL
        ORDER BY internal_code, plate_number
        `,
        [org_id]
      );
    }

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching vehicles:', err);
    res.status(500).json({ message: 'Failed to fetch vehicles' });
  }
});

// POST /vehicles  – create
router.post('/', async (req, res) => {
  try {
    const {
      org_id,
      primary_department_id,
      internal_code,
      plate_number,
      vin,
      vehicle_type,
      brand,
      model,
      year,
      fuel_type,
      odometer_km,
      max_load_kg,
      status,
      is_available_for_planning,
    } = req.body;

    if (!org_id || !internal_code || !plate_number || !vehicle_type) {
      return res.status(400).json({
        message: 'org_id, internal_code, plate_number and vehicle_type are required',
      });
    }

    const finalStatus = status && status.trim() ? status.trim() : 'active';
    const finalAvailable =
      typeof is_available_for_planning === 'boolean'
        ? is_available_for_planning
        : true;

    const result = await pool.query(
      `
      INSERT INTO vehicles (
        vehicle_id,
        org_id,
        primary_department_id,
        internal_code,
        plate_number,
        vin,
        vehicle_type,
        brand,
        model,
        year,
        fuel_type,
        odometer_km,
        max_load_kg,
        status,
        is_available_for_planning,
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
        $12,
        $13,
        $14,
        NOW(),
        NOW()
      )
      RETURNING
        vehicle_id,
        org_id,
        primary_department_id,
        internal_code,
        plate_number,
        vin,
        vehicle_type,
        brand,
        model,
        year,
        fuel_type,
        odometer_km,
        max_load_kg,
        status,
        is_available_for_planning,
        created_at,
        updated_at
      `,
      [
        org_id,
        primary_department_id || null,
        internal_code.trim(),
        plate_number.trim(),
        vin || null,
        vehicle_type.trim(),
        brand || null,
        model || null,
        year || null,
        fuel_type || null,
        odometer_km || null,
        max_load_kg || null,
        finalStatus,
        finalAvailable,
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error creating vehicle:', err);
    res.status(500).json({ message: 'Failed to create vehicle' });
  }
});

// PUT /vehicles/:vehicleId – edit
router.put('/:vehicleId', async (req, res) => {
  try {
    const { vehicleId } = req.params;
    const {
      primary_department_id,
      internal_code,
      plate_number,
      vin,
      vehicle_type,
      brand,
      model,
      year,
      fuel_type,
      odometer_km,
      max_load_kg,
      status,
      is_available_for_planning,
    } = req.body;

    const finalStatus = status && status.trim() ? status.trim() : 'active';
    const finalAvailable =
      typeof is_available_for_planning === 'boolean'
        ? is_available_for_planning
        : true;

    const result = await pool.query(
      `
      UPDATE vehicles
      SET
        primary_department_id = $1,
        internal_code = $2,
        plate_number = $3,
        vin = $4,
        vehicle_type = $5,
        brand = $6,
        model = $7,
        year = $8,
        fuel_type = $9,
        odometer_km = $10,
        max_load_kg = $11,
        status = $12,
        is_available_for_planning = $13,
        updated_at = NOW()
      WHERE vehicle_id = $14
        AND deleted_at IS NULL
      RETURNING
        vehicle_id,
        org_id,
        primary_department_id,
        internal_code,
        plate_number,
        vin,
        vehicle_type,
        brand,
        model,
        year,
        fuel_type,
        odometer_km,
        max_load_kg,
        status,
        is_available_for_planning,
        created_at,
        updated_at
      `,
      [
        primary_department_id || null,
        internal_code.trim(),
        plate_number.trim(),
        vin || null,
        vehicle_type.trim(),
        brand || null,
        model || null,
        year || null,
        fuel_type || null,
        odometer_km || null,
        max_load_kg || null,
        finalStatus,
        finalAvailable,
        vehicleId,
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Vehicle not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating vehicle:', err);
    res.status(500).json({ message: 'Failed to update vehicle' });
  }
});

// DELETE /vehicles/:vehicleId – soft delete
router.delete('/:vehicleId', async (req, res) => {
  try {
    const { vehicleId } = req.params;

    await pool.query(
      `
      UPDATE vehicles
      SET deleted_at = NOW(), updated_at = NOW()
      WHERE vehicle_id = $1
      `,
      [vehicleId]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting vehicle:', err);
    res.status(500).json({ message: 'Failed to delete vehicle' });
  }
});

module.exports = router;
