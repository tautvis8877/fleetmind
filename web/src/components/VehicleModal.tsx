import React, { useEffect, useState } from 'react';
import { createVehicle, updateVehicle, deleteVehicle } from '../api/vehicles';
import type { Vehicle } from '../api/vehicles';

interface VehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  departmentId: string | null;
  vehicle?: Vehicle | null;
  onSaved: () => void;
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.5rem',
  borderRadius: 6,
  border: '1px solid #374151',
  background: '#020617',
  color: 'white',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  marginBottom: 4,
};

const VehicleModal: React.FC<VehicleModalProps> = ({
  isOpen,
  onClose,
  orgId,
  departmentId,
  vehicle,
  onSaved,
}) => {
  const isEdit = !!vehicle;

  const [internalCode, setInternalCode] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [vin, setVin] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState<string>('');
  const [fuelType, setFuelType] = useState('');
  const [odometerKm, setOdometerKm] = useState<string>('');
  const [maxLoadKg, setMaxLoadKg] = useState<string>('');
  const [status, setStatus] = useState('active');
  const [isAvailable, setIsAvailable] = useState(true);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    setError(null);

    if (vehicle) {
      setInternalCode(vehicle.internal_code || '');
      setPlateNumber(vehicle.plate_number || '');
      setVehicleType(vehicle.vehicle_type || '');
      setVin(vehicle.vin || '');
      setBrand(vehicle.brand || '');
      setModel(vehicle.model || '');
      setYear(vehicle.year ? String(vehicle.year) : '');
      setFuelType(vehicle.fuel_type || '');
      setOdometerKm(vehicle.odometer_km ? String(vehicle.odometer_km) : '');
      setMaxLoadKg(vehicle.max_load_kg ? String(vehicle.max_load_kg) : '');
      setStatus(vehicle.status || 'active');
      setIsAvailable(vehicle.is_available_for_planning ?? true);
    } else {
      setInternalCode('');
      setPlateNumber('');
      setVehicleType('');
      setVin('');
      setBrand('');
      setModel('');
      setYear('');
      setFuelType('');
      setOdometerKm('');
      setMaxLoadKg('');
      setStatus('active');
      setIsAvailable(true);
    }
  }, [isOpen, vehicle]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setError(null);

    if (!internalCode.trim() || !plateNumber.trim() || !vehicleType.trim()) {
      setError('Internal code, plate number and vehicle type are required.');
      return;
    }

    if (!orgId) {
      setError('Missing organization for current user.');
      return;
    }

    setSaving(true);

    const payload = {
      org_id: orgId,
      primary_department_id: departmentId || null,
      internal_code: internalCode.trim(),
      plate_number: plateNumber.trim(),
      vin: vin.trim() || null,
      vehicle_type: vehicleType.trim(),
      brand: brand.trim() || null,
      model: model.trim() || null,
      year: year ? Number(year) : null,
      fuel_type: fuelType.trim() || null,
      odometer_km: odometerKm ? Number(odometerKm) : null,
      max_load_kg: maxLoadKg ? Number(maxLoadKg) : null,
      status: status.trim(),
      is_available_for_planning: isAvailable,
    };

    try {
      if (isEdit && vehicle) {
        await updateVehicle(vehicle.vehicle_id, {
          primary_department_id: payload.primary_department_id,
          internal_code: payload.internal_code,
          plate_number: payload.plate_number,
          vin: payload.vin,
          vehicle_type: payload.vehicle_type,
          brand: payload.brand,
          model: payload.model,
          year: payload.year,
          fuel_type: payload.fuel_type,
          odometer_km: payload.odometer_km,
          max_load_kg: payload.max_load_kg,
          status: payload.status,
          is_available_for_planning: payload.is_available_for_planning,
        });
      } else {
        await createVehicle(payload);
      }

      onSaved();
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to save vehicle');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!vehicle) return;
    const confirmed = window.confirm(
      `Are you sure you want to delete vehicle ${vehicle.internal_code}?`
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      await deleteVehicle(vehicle.vehicle_id);
      onSaved();
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to delete vehicle');
    } finally {
      setDeleting(false);
    }
  };
  const handleClose = () => {
    if (!saving && !deleting) {
      onClose();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
      }}
    >
      <div
        style={{
          width: 650,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#1f2937',
          padding: '1.5rem',
          borderRadius: 8,
        }}
      >
        <h2 style={{ marginBottom: '0.75rem' }}>
          {isEdit ? 'Edit Vehicle' : 'Create Vehicle'}
        </h2>

        {error && (
          <div
            style={{
              background: '#7f1d1d',
              color: 'white',
              padding: '0.5rem 0.75rem',
              borderRadius: 6,
              marginBottom: '0.75rem',
            }}
          >
            {error}
          </div>
        )}

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Internal code *</label>
          <input style={inputStyle} value={internalCode} onChange={(e) => setInternalCode(e.target.value)} />
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Plate number *</label>
          <input style={inputStyle} value={plateNumber} onChange={(e) => setPlateNumber(e.target.value)} />
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Vehicle type *</label>
          <input style={inputStyle} value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} />
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>VIN</label>
          <input style={inputStyle} value={vin} onChange={(e) => setVin(e.target.value)} />
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Brand</label>
          <input style={inputStyle} value={brand} onChange={(e) => setBrand(e.target.value)} />
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Model</label>
          <input style={inputStyle} value={model} onChange={(e) => setModel(e.target.value)} />
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Year</label>
          <input style={inputStyle} type="number" value={year} onChange={(e) => setYear(e.target.value)} />
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Fuel type</label>
          <input style={inputStyle} value={fuelType} onChange={(e) => setFuelType(e.target.value)} />
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Odometer (km)</label>
          <input style={inputStyle} type="number" value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} />
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Max load (kg)</label>
          <input style={inputStyle} type="number" value={maxLoadKg} onChange={(e) => setMaxLoadKg(e.target.value)} />
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Status</label>
          <select style={inputStyle} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="active">Active</option>
            <option value="maintenance">Maintenance</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>
            <input type="checkbox" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)} style={{ marginRight: 6 }} />
            Available for planning
          </label>
        </div>

        <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'space-between' }}>
          {isEdit ? (
            <button
              onClick={handleDelete}
              disabled={deleting}
              style={{ padding: '0.45rem 0.9rem', background: '#b91c1c', border: 'none', color: 'white', borderRadius: 6 }}
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          ) : (
            <div />
          )}

          <div>
            <button
              onClick={handleClose}
              disabled={saving}
              style={{ padding: '0.45rem 0.9rem', background: '#6b7280', border: 'none', color: 'white', borderRadius: 6, marginRight: 8 }}
            >
              Cancel
            </button>

            <button
              onClick={handleSave}
              disabled={saving}
              style={{ padding: '0.45rem 0.9rem', background: '#10b981', border: 'none', color: 'white', borderRadius: 6 }}
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VehicleModal;
