import React, { useEffect, useState } from 'react';
import { getUsers } from '../api/users';
import type { OrgUser, UserRole } from '../api/users';
import UserModal from '../components/UserModal';

const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<OrgUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterRole, setFilterRole] = useState<'all' | UserRole>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<OrgUser | null>(null);

  const currentUserJson = localStorage.getItem('currentUser');
  const currentUser = currentUserJson ? JSON.parse(currentUserJson) : null;
  const orgId: string | null = currentUser?.org_id || null;

  async function loadUsers() {
    if (!orgId) return;
    setLoading(true);
    try {
      const data = await getUsers(orgId);
      setUsers(data);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  const openCreateModal = () => {
    setSelectedUser(null);
    setModalOpen(true);
  };

  const openEditModal = (user: OrgUser) => {
    setSelectedUser(user);
    setModalOpen(true);
  };

  const handleSaved = async () => {
    // Po išsaugojimo tiesiog persikraunam sąrašą iš API
    await loadUsers();
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedUser(null);
  };

  const visibleUsers =
    filterRole === 'all'
      ? users
      : users.filter((u) => (u.role as UserRole | null) === filterRole);

  return (
    <div style={{ padding: '2rem' }}>
      <h1 style={{ marginBottom: '1.5rem' }}>Users</h1>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: '1rem',
        }}
      >
        {/* Role Filter */}
        <select
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value as 'all' | UserRole)}
          style={{
            padding: '0.5rem',
            borderRadius: 6,
            background: '#1f2937',
            color: 'white',
            border: '1px solid #374151',
          }}
        >
          <option value="all">All Roles</option>
          <option value="leader">Leaders</option>
          <option value="driver">Drivers</option>
          <option value="assistant">Assistants</option>
          <option value="admin">Admins</option>
        </select>

        <button
          onClick={openCreateModal}
          style={{
            padding: '0.5rem 1rem',
            background: '#3b82f6',
            border: 'none',
            color: 'white',
            borderRadius: 6,
            cursor: 'pointer',
          }}
        >
          + Create User
        </button>
      </div>

      {loading ? (
        <p>Loading users...</p>
      ) : visibleUsers.length === 0 ? (
        <p>No users found.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#1e293b' }}>
            <tr>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>
                Name
              </th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>
                Email
              </th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>
                Role
              </th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>
                Active
              </th>
              <th style={{ padding: 8, borderBottom: '1px solid #334155' }} />
            </tr>
          </thead>
          <tbody>
            {visibleUsers.map((u) => (
              <tr key={u.user_id} style={{ background: '#0f172a' }}>
                <td style={{ padding: 8 }}>
                  {u.first_name} {u.last_name}
                </td>
                <td style={{ padding: 8 }}>{u.email}</td>
                <td style={{ padding: 8 }}>{u.role || '-'}</td>
                <td style={{ padding: 8 }}>{u.is_active ? 'Yes' : 'No'}</td>
                <td style={{ padding: 8, textAlign: 'right' }}>
                  <button
                    onClick={() => openEditModal(u)}
                    style={{
                      padding: '0.3rem 0.7rem',
                      background: '#3b82f6',
                      border: 'none',
                      color: 'white',
                      borderRadius: 6,
                      cursor: 'pointer',
                    }}
                  >
                    Manage
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Modal */}
      {orgId && (
        <UserModal
          isOpen={modalOpen}
          onClose={handleCloseModal}
          user={selectedUser}
          orgId={orgId}
          onSaved={() => {
            handleSaved();
            // Jei tai create ir yra sugeneruotas slaptažodis, jis rodomas pačiame modale.
          }}
        />
      )}
    </div>
  );
};

export default UsersPage;
