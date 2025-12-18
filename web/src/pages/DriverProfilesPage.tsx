import React, { useEffect, useState } from 'react';
import { getDrivers } from '../api/drivers';
import type { DriverProfile } from '../api/drivers';
import DriverModal from '../components/DriverModal';
import DriverEditModal from '../components/DriverEditModal';
import { getDepartmentsForUser } from '../api/departments';

const DriverProfilesPage: React.FC = () => {
  const [drivers, setDrivers] = useState<DriverProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<DriverProfile | null>(null);
  const [resolvedDepartmentId, setResolvedDepartmentId] = useState<string | null>(null);

  const currentUserJson = localStorage.getItem('currentUser');
  const currentUser = currentUserJson ? JSON.parse(currentUserJson) : null;

  const orgId: string | null = currentUser?.org_id || null;
  const userId: string | null = currentUser?.user_id || currentUser?.userId || null;

  // bandome paimti departamentą iš currentUser, jei ten jau yra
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

    // jeigu currentUser jau turi departamentą – naudojam tą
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

  async function loadDrivers(deptId: string | null) {
    if (!orgId) {
      setDrivers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // jeigu turime departamentą – filtruojam pagal jį,
      // jeigu ne – kraunam visus orgo driverius
      const list = await getDrivers(orgId, deptId);
      setDrivers(list);
    } catch (err) {
      console.error('Failed to load drivers:', err);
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
    // kai tik turime (arba neturime) department, kraunam driverius
    loadDrivers(resolvedDepartmentId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedDepartmentId]);

  const openCreate = () => {
    if (!resolvedDepartmentId) {
      alert('No department detected for this user. Driver must belong to a department.');
      return;
    }
    setCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    setCreateModalOpen(false);
  };

  const handleCreated = async () => {
    await loadDrivers(resolvedDepartmentId);
  };

  const handleRowClick = (driver: DriverProfile) => {
    setSelectedDriver(driver);
    setEditModalOpen(true);
  };

  const closeEditModal = () => {
    setEditModalOpen(false);
    setSelectedDriver(null);
  };

  const handleEdited = async () => {
    await loadDrivers(resolvedDepartmentId);
  };

  return (
    <div style={{ padding: '2rem' }}>
      <h1 style={{ marginBottom: '1.5rem' }}>Driver Profiles</h1>

      {/* Create Button */}
      <div style={{ marginBottom: '1rem', textAlign: 'right' }}>
        <button
          onClick={openCreate}
          style={{
            padding: '0.5rem 1rem',
            background: resolvedDepartmentId ? '#3b82f6' : '#6b7280',
            border: 'none',
            color: 'white',
            borderRadius: 6,
            cursor: resolvedDepartmentId ? 'pointer' : 'not-allowed',
          }}
        >
          + Create Driver
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <p>Loading drivers...</p>
      ) : drivers.length === 0 ? (
        <p>
          No drivers found
          {resolvedDepartmentId ? ' for this department.' : ' for this organization.'}
        </p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#1e293b' }}>
            <tr>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Name</th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Email</th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {drivers.map((d) => (
              <tr
                key={d.user_id}
                style={{ background: '#0f172a', cursor: 'pointer' }}
                onClick={() => handleRowClick(d)}
              >
                <td style={{ padding: 8 }}>
                  {d.first_name} {d.last_name}
                </td>
                <td style={{ padding: 8 }}>{d.email}</td>
                <td style={{ padding: 8 }}>{d.is_active ? 'Active' : 'Inactive'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Create Modal */}
      {orgId && resolvedDepartmentId && (
        <DriverModal
          isOpen={createModalOpen}
          onClose={closeCreateModal}
          orgId={orgId}
          departmentId={resolvedDepartmentId}
          onCreated={handleCreated}
        />
      )}

      {/* Edit Modal */}
      {editModalOpen && selectedDriver && (
        <DriverEditModal
          isOpen={editModalOpen}
          onClose={closeEditModal}
          driver={selectedDriver}
          onSaved={handleEdited}
        />
      )}
    </div>
  );
};

export default DriverProfilesPage;
