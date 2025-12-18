import React, { useEffect, useState } from 'react';
import { getVehicles } from '../api/vehicles';
import type { Vehicle } from '../api/vehicles';
import VehicleModal from '../components/VehicleModal';
import { getDepartmentsForUser } from '../api/departments';

const VehiclesPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [resolvedDepartmentId, setResolvedDepartmentId] = useState<string | null>(null);

  const currentUserJson = localStorage.getItem('currentUser');
  const currentUser = currentUserJson ? JSON.parse(currentUserJson) : null;

  const orgId: string | null = currentUser?.org_id || null;
  const userId: string | null = currentUser?.user_id || currentUser?.userId || null;

  const departmentFromUser: string | null =
    currentUser?.department_id ||
    currentUser?.departmentId ||
    currentUser?.department?.department_id ||
    currentUser?.department?.id ||
    null;

  async function resolveDepartment() {
    if (!userId) {
      setResolvedDepartmentId(null);
      return;
    }

    if (departmentFromUser) {
      setResolvedDepartmentId(departmentFromUser);
      return;
    }

    try {
      const deps = await getDepartmentsForUser(userId);
      if (deps.length > 0) {
        setResolvedDepartmentId(deps[0].department_id);
      } else {
        setResolvedDepartmentId(null);
      }
    } catch (err) {
      console.error('Failed to resolve department for user:', err);
      setResolvedDepartmentId(null);
    }
  }

  async function loadVehicles(deptId: string | null) {
    if (!orgId) {
      setVehicles([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const list = await getVehicles(orgId, deptId);
      setVehicles(list);
    } catch (err) {
      console.error('Failed to load vehicles:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    (async () => {
      await resolveDepartment();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadVehicles(resolvedDepartmentId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedDepartmentId]);

  const openCreate = () => {
    setSelectedVehicle(null);
    setModalOpen(true);
  };

  const openEdit = (vehicle: Vehicle) => {
    setSelectedVehicle(vehicle);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setSelectedVehicle(null);
  };

  const handleSaved = async () => {
    await loadVehicles(resolvedDepartmentId);
  };

  const statusBadge = (status: string) => {
    let bg = 'rgba(148,163,184,0.18)';
    let color = '#e5e7eb';

    if (status === 'active') {
      bg = 'rgba(34,197,94,0.15)';
      color = '#22c55e';
    } else if (status === 'maintenance') {
      bg = 'rgba(234,179,8,0.15)';
      color = '#eab308';
    } else if (status === 'inactive') {
      bg = 'rgba(239,68,68,0.15)';
      color = '#ef4444';
    }

    return (
      <span
        style={{
          display: 'inline-block',
          padding: '0.15rem 0.45rem',
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 500,
          backgroundColor: bg,
          color,
        }}
      >
        {status}
      </span>
    );
  };

  return (
    <div style={{ padding: '2rem' }}>
      <h1 style={{ marginBottom: '1.5rem' }}>Vehicles</h1>

      {/* Create Button */}
      <div style={{ marginBottom: '1rem', textAlign: 'right' }}>
        <button
          onClick={openCreate}
          style={{
            padding: '0.5rem 1rem',
            background: '#3b82f6',
            border: 'none',
            color: 'white',
            borderRadius: 6,
            cursor: 'pointer',
          }}
        >
          + Create Vehicle
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <p>Loading vehicles...</p>
      ) : vehicles.length === 0 ? (
        <p>
          No vehicles found
          {resolvedDepartmentId ? ' for this department.' : ' for this organization.'}
        </p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#1e293b' }}>
            <tr>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Code</th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Plate</th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Type</th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Brand / Model</th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Status</th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Available</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.map((v) => (
              <tr
                key={v.vehicle_id}
                style={{ background: '#0f172a', cursor: 'pointer' }}
                onClick={() => openEdit(v)}
              >
                <td style={{ padding: 8 }}>{v.internal_code}</td>
                <td style={{ padding: 8 }}>{v.plate_number}</td>
                <td style={{ padding: 8 }}>{v.vehicle_type}</td>
                <td style={{ padding: 8 }}>
                  {v.brand || v.model
                    ? `${v.brand || ''}${v.brand && v.model ? ' ' : ''}${v.model || ''}`
                    : '-'}
                </td>
                <td style={{ padding: 8 }}>{statusBadge(v.status)}</td>
                <td style={{ padding: 8 }}>
                  {v.is_available_for_planning ? (
                    <span style={{ color: '#22c55e', fontSize: 13 }}>Yes</span>
                  ) : (
                    <span style={{ color: '#ef4444', fontSize: 13 }}>No</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Modal */}
      {orgId && (
        <VehicleModal
          isOpen={modalOpen}
          onClose={closeModal}
          orgId={orgId}
          departmentId={resolvedDepartmentId}
          vehicle={selectedVehicle}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
};

export default VehiclesPage;
