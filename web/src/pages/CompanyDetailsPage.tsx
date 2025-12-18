import React, { useEffect, useState } from 'react';
import ChangePasswordSection from '../components/ChangePasswordSection';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getDepartmentLeaders,
  createDepartmentLeader,
} from '../api/departments';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

const CompanyDetailsPage: React.FC = () => {
  const { org_id } = useParams();
  const navigate = useNavigate();

  const [company, setCompany] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);

  const [departments, setDepartments] = useState<any[]>([]);
  const [deptLoading, setDeptLoading] = useState(true);

  const [showDeptCreate, setShowDeptCreate] = useState(false);
  const [newDept, setNewDept] = useState({ name: '', code: '' });

  // company login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginUserExists, setLoginUserExists] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);

  // department modal state
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [activeDept, setActiveDept] = useState<any | null>(null);
  const [deptSaving, setDeptSaving] = useState(false);

  const [deptLeaders, setDeptLeaders] = useState<any[]>([]);
  const [leadersLoading, setLeadersLoading] = useState(false);
  const [newLeader, setNewLeader] = useState({
    first_name: '',
    last_name: '',
    email: '',
  });
  const [leaderSaving, setLeaderSaving] = useState(false);
  const [generatedLeaderPassword, setGeneratedLeaderPassword] = useState<string | null>(
    null
  );

  async function loadCompany() {
    const token = localStorage.getItem('accessToken');
    const res = await fetch(`${API_BASE_URL}/companies/${org_id}`, {
      headers: { Authorization: `Bearer ${token ?? ''}` },
    });

    const data = await res.json();
    setCompany(data);
    setLoading(false);
  }

  async function loadDepartments() {
    if (!org_id) return;
    setDeptLoading(true);
    try {
      const data = await getDepartments(org_id);
      setDepartments(data);
    } finally {
      setDeptLoading(false);
    }
  }

  async function loadLoginUser() {
    if (!org_id) return;
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_BASE_URL}/companies/${org_id}/login-user`, {
        headers: { Authorization: `Bearer ${token ?? ''}` },
      });

      if (!res.ok) return;
      const data = await res.json();
      if (data) {
        setLoginEmail(data.email || '');
        setLoginUserExists(true);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadCompany();
    loadDepartments();
    loadLoginUser();
  }, []);

  const saveCompany = async () => {
    const token = localStorage.getItem('accessToken');

    await fetch(`${API_BASE_URL}/companies/${org_id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token ?? ''}`,
      },
      body: JSON.stringify(company),
    });

    setEditMode(false);
    loadCompany();
  };

  const deleteCompany = async () => {
    if (!window.confirm('Are you sure you want to delete this company?')) return;

    const token = localStorage.getItem('accessToken');

    await fetch(`${API_BASE_URL}/companies/${org_id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token ?? ''}`,
      },
    });

    navigate('/companies');
  };

  const saveNewDept = async () => {
    if (!org_id) return;
    if (!newDept.name.trim()) {
      alert('Department name is required');
      return;
    }

    await createDepartment(org_id, {
      name: newDept.name.trim(),
      code: newDept.code.trim() || undefined,
    });

    setShowDeptCreate(false);
    setNewDept({ name: '', code: '' });
    loadDepartments();
  };

  const openDeptModal = async (dept: any) => {
    setActiveDept({ ...dept });
    setDeptModalOpen(true);
    setGeneratedLeaderPassword(null);
    setNewLeader({ first_name: '', last_name: '', email: '' });
    await loadDeptLeaders(dept.department_id);
  };

  const closeDeptModal = () => {
    setDeptModalOpen(false);
    setActiveDept(null);
    setDeptLeaders([]);
    setGeneratedLeaderPassword(null);
  };

  const loadDeptLeaders = async (department_id: string) => {
    setLeadersLoading(true);
    try {
      const data = await getDepartmentLeaders(department_id);
      setDeptLeaders(data);
    } finally {
      setLeadersLoading(false);
    }
  };

  const saveActiveDept = async () => {
    if (!activeDept) return;
    setDeptSaving(true);
    try {
      await updateDepartment(activeDept.department_id, {
        name: activeDept.name,
        code: activeDept.code,
        is_active: activeDept.is_active,
      });
      await loadDepartments();
      await loadDeptLeaders(activeDept.department_id);
    } finally {
      setDeptSaving(false);
    }
  };

  const removeDept = async (department_id: string) => {
    if (!window.confirm('Delete this department?')) return;
    await deleteDepartment(department_id);
    loadDepartments();
    if (activeDept && activeDept.department_id === department_id) {
      closeDeptModal();
    }
  };

  const saveNewLeader = async () => {
    if (!activeDept) return;
    if (
      !newLeader.first_name.trim() ||
      !newLeader.last_name.trim() ||
      !newLeader.email.trim()
    ) {
      alert('All fields are required for leader');
      return;
    }

    setLeaderSaving(true);
    setGeneratedLeaderPassword(null);
    try {
      const data = await createDepartmentLeader(activeDept.department_id, {
        first_name: newLeader.first_name.trim(),
        last_name: newLeader.last_name.trim(),
        email: newLeader.email.trim(),
      });

      setGeneratedLeaderPassword(data.password || null);
      setNewLeader({ first_name: '', last_name: '', email: '' });
      await loadDeptLeaders(activeDept.department_id);
    } finally {
      setLeaderSaving(false);
    }
  };

  const generateLogin = async () => {
    if (!org_id) return;
    if (!loginEmail.trim()) {
      alert('Login email is required');
      return;
    }

    setLoginLoading(true);
    setGeneratedPassword(null);

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_BASE_URL}/companies/${org_id}/generate-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token ?? ''}`,
        },
        body: JSON.stringify({ email: loginEmail.trim() }),
      });

      if (!res.ok) {
        alert('Failed to generate login');
        return;
      }

      const data = await res.json();
      setLoginUserExists(true);
      setGeneratedPassword(data.password);

      alert('Login created/updated. Copy this password now – it will not be shown again.');
    } finally {
      setLoginLoading(false);
    }
  };

  if (loading || !company) return <p>Loading...</p>;

  return (
    <div style={{ padding: '2rem' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: '1.5rem',
        }}
      >
        <h1>{company.name}</h1>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {!editMode && (
            <button
              onClick={() => setEditMode(true)}
              style={{
                padding: '0.5rem 1rem',
                background: '#3b82f6',
                border: 'none',
                color: 'white',
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              Edit
            </button>
          )}

          <button
            onClick={deleteCompany}
            style={{
              padding: '0.5rem 1rem',
              background: '#ef4444',
              border: 'none',
              color: 'white',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            Delete
          </button>
        </div>
      </div>

      {/* Company info */}
      <div
        style={{
          background: '#1f2937',
          padding: '1.5rem',
          borderRadius: 8,
          maxWidth: 600,
          marginBottom: '2rem',
        }}
      >
        {Object.keys(company).map((key) => {
          if (['org_id', 'created_at', 'updated_at', 'deleted_at', 'settings'].includes(key))
            return null;

          return (
            <div key={key} style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: 4 }}>{key}</label>

              {editMode ? (
                <input
                  value={company[key] ?? ''}
                  onChange={(e) => setCompany({ ...company, [key]: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.5rem',
                    background: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: 6,
                    color: 'white',
                  }}
                />
              ) : (
                <div
                  style={{
                    padding: '0.5rem',
                    background: '#0f172a',
                    borderRadius: 6,
                  }}
                >
                  {String(company[key])}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {editMode && (
        <div style={{ marginBottom: '2rem' }}>
          <button
            onClick={saveCompany}
            style={{
              padding: '0.5rem 1rem',
              background: '#10b981',
              border: 'none',
              color: 'white',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            Save
          </button>

          <button
            onClick={() => setEditMode(false)}
            style={{
              marginLeft: '1rem',
              padding: '0.5rem 1rem',
              background: '#6b7280',
              border: 'none',
              color: 'white',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Company login */}
      <div
        style={{
          background: '#1f2937',
          padding: '1.5rem',
          borderRadius: 8,
          maxWidth: 600,
          marginBottom: '2rem',
        }}
      >
        <h2 style={{ marginBottom: '0.75rem' }}>Company login</h2>
        <p style={{ fontSize: 13, color: '#9ca3af', marginBottom: '1rem' }}>
          Šis prisijungimas skirtas kompanijos savininkui/adminui prisijungti prie admin panelės.
          Slaptažodis sugeneruojamas čia ir prisijungus bus reikalaujama jį pasikeisti (kai
          įdiegsim password-change flow).
        </p>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={{ display: 'block', marginBottom: 4 }}>Login email</label>
          <input
            type="email"
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            style={{
              width: '100%',
              padding: '0.5rem',
              borderRadius: 6,
              border: '1px solid #374151',
              background: '#020617',
              color: '#e5e7eb',
            }}
          />
        </div>
{/* User password change */}
<ChangePasswordSection />
        <div style={{ marginBottom: '0.75rem' }}>
          <button
            onClick={generateLogin}
            disabled={loginLoading}
            style={{
              padding: '0.45rem 0.9rem',
              background: loginLoading ? '#6b7280' : '#3b82f6',
              border: 'none',
              color: 'white',
              borderRadius: 6,
              cursor: loginLoading ? 'default' : 'pointer',
              fontSize: 14,
            }}
          >
            {loginUserExists ? 'Regenerate login password' : 'Create login'}
          </button>
        </div>

        {generatedPassword && (
          <div
            style={{
              marginTop: '0.75rem',
              padding: '0.75rem',
              background: '#0f172a',
              borderRadius: 6,
            }}
          >
            <div style={{ fontSize: 13, color: '#9ca3af', marginBottom: 4 }}>
              Newly generated password (copy now):
            </div>
            <div
              style={{
                fontFamily: 'monospace',
                fontSize: 16,
                letterSpacing: 1,
              }}
            >
              {generatedPassword}
            </div>
          </div>
        )}
      </div>

      {/* Departments section */}
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
          }}
        >
          <h2>Departments</h2>
          <button
            onClick={() => setShowDeptCreate(true)}
            style={{
              padding: '0.4rem 0.8rem',
              background: '#3b82f6',
              border: 'none',
              color: 'white',
              borderRadius: 6,
              cursor: 'pointer',
              fontSize: 14,
            }}
          >
            + Add Department
          </button>
        </div>

        {deptLoading ? (
          <p>Loading departments...</p>
        ) : departments.length === 0 ? (
          <p>No departments yet.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: '#1e293b' }}>
              <tr>
                <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Name</th>
                <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Code</th>
                <th style={{ padding: 8, borderBottom: '1px solid #334155' }}>Active</th>
                <th style={{ padding: 8, borderBottom: '1px solid #334155' }} />
              </tr>
            </thead>
            <tbody>
              {departments.map((d) => (
                <tr
                  key={d.department_id}
                  style={{ background: '#0f172a', cursor: 'pointer' }}
                  onClick={() => openDeptModal(d)}
                >
                  <td style={{ padding: 8 }}>{d.name}</td>
                  <td style={{ padding: 8 }}>{d.code}</td>
                  <td style={{ padding: 8 }}>{d.is_active ? 'Yes' : 'No'}</td>
                  <td style={{ padding: 8, textAlign: 'right' }}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openDeptModal(d);
                      }}
                      style={{
                        padding: '0.3rem 0.7rem',
                        background: '#3b82f6',
                        border: 'none',
                        color: 'white',
                        borderRadius: 4,
                        cursor: 'pointer',
                        marginRight: 6,
                      }}
                    >
                      Manage
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeDept(d.department_id);
                      }}
                      style={{
                        padding: '0.3rem 0.7rem',
                        background: '#ef4444',
                        border: 'none',
                        color: 'white',
                        borderRadius: 4,
                        cursor: 'pointer',
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Create department modal */}
        {showDeptCreate && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                background: '#111827',
                padding: '1.5rem',
                borderRadius: 8,
                width: 400,
                boxShadow: '0 10px 25px rgba(0,0,0,0.6)',
              }}
            >
              <h3 style={{ marginBottom: '1rem' }}>Create Department</h3>

              <div style={{ marginBottom: '0.75rem' }}>
                <label style={{ display: 'block', marginBottom: 4 }}>Name</label>
                <input
                  value={newDept.name}
                  onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.5rem',
                    borderRadius: 6,
                    border: '1px solid #374151',
                    background: '#020617',
                    color: '#e5e7eb',
                  }}
                />
              </div>

              <div style={{ marginBottom: '0.75rem' }}>
                <label style={{ display: 'block', marginBottom: 4 }}>
                  Code (optional)
                </label>
                <input
                  value={newDept.code}
                  onChange={(e) => setNewDept({ ...newDept, code: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.5rem',
                    borderRadius: 6,
                    border: '1px solid #374151',
                    background: '#020617',
                    color: '#e5e7eb',
                  }}
                />
              </div>

              <div style={{ marginTop: '1rem', textAlign: 'right' }}>
                <button
                  onClick={() => {
                    setShowDeptCreate(false);
                    setNewDept({ name: '', code: '' });
                  }}
                  style={{
                    padding: '0.4rem 0.8rem',
                    background: '#6b7280',
                    border: 'none',
                    color: 'white',
                    borderRadius: 6,
                    cursor: 'pointer',
                    marginRight: 8,
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={saveNewDept}
                  style={{
                    padding: '0.4rem 0.8rem',
                    background: '#10b981',
                    border: 'none',
                    color: 'white',
                    borderRadius: 6,
                    cursor: 'pointer',
                  }}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Department details + leaders modal */}
        {deptModalOpen && activeDept && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                background: '#111827',
                padding: '1.5rem',
                borderRadius: 8,
                width: 700,
                maxHeight: '90vh',
                overflowY: 'auto',
                boxShadow: '0 10px 25px rgba(0,0,0,0.6)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1rem',
                }}
              >
                <h3>Department: {activeDept.name}</h3>
                <button
                  onClick={closeDeptModal}
                  style={{
                    padding: '0.3rem 0.7rem',
                    background: '#6b7280',
                    border: 'none',
                    color: 'white',
                    borderRadius: 4,
                    cursor: 'pointer',
                  }}
                >
                  Close
                </button>
              </div>

              {/* Dept edit */}
              <div
                style={{
                  marginBottom: '1.5rem',
                  paddingBottom: '1rem',
                  borderBottom: '1px solid #374151',
                }}
              >
                <h4 style={{ marginBottom: '0.75rem' }}>Department details</h4>

                <div style={{ marginBottom: '0.75rem' }}>
                  <label style={{ display: 'block', marginBottom: 4 }}>Name</label>
                  <input
                    value={activeDept.name}
                    onChange={(e) =>
                      setActiveDept({ ...activeDept, name: e.target.value })
                    }
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: 6,
                      border: '1px solid #374151',
                      background: '#020617',
                      color: '#e5e7eb',
                    }}
                  />
                </div>

                <div style={{ marginBottom: '0.75rem' }}>
                  <label style={{ display: 'block', marginBottom: 4 }}>Code</label>
                  <input
                    value={activeDept.code || ''}
                    onChange={(e) =>
                      setActiveDept({ ...activeDept, code: e.target.value })
                    }
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: 6,
                      border: '1px solid #374151',
                      background: '#020617',
                      color: '#e5e7eb',
                    }}
                  />
                </div>

                <div style={{ marginBottom: '0.75rem' }}>
                  <label style={{ display: 'block', marginBottom: 4 }}>Active</label>
                  <select
                    value={activeDept.is_active ? 'true' : 'false'}
                    onChange={(e) =>
                      setActiveDept({
                        ...activeDept,
                        is_active: e.target.value === 'true',
                      })
                    }
                    style={{
                      padding: '0.5rem',
                      borderRadius: 6,
                      border: '1px solid #374151',
                      background: '#020617',
                      color: '#e5e7eb',
                    }}
                  >
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </div>

                <button
                  onClick={saveActiveDept}
                  disabled={deptSaving}
                  style={{
                    marginTop: '0.5rem',
                    padding: '0.4rem 0.9rem',
                    background: deptSaving ? '#6b7280' : '#10b981',
                    border: 'none',
                    color: 'white',
                    borderRadius: 6,
                    cursor: deptSaving ? 'default' : 'pointer',
                    fontSize: 14,
                  }}
                >
                  {deptSaving ? 'Saving...' : 'Save department'}
                </button>
              </div>

              {/* Leaders */}
              <div>
                <h4 style={{ marginBottom: '0.75rem' }}>Department leaders</h4>

                {leadersLoading ? (
                  <p>Loading leaders...</p>
                ) : deptLeaders.length === 0 ? (
                  <p>No leaders yet.</p>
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
                          Active
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {deptLeaders.map((l) => (
                        <tr key={l.user_id} style={{ background: '#0f172a' }}>
                          <td style={{ padding: 8 }}>
                            {l.first_name} {l.last_name}
                          </td>
                          <td style={{ padding: 8 }}>{l.email}</td>
                          <td style={{ padding: 8 }}>{l.is_active ? 'Yes' : 'No'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {/* New leader form */}
                <div
                  style={{
                    marginTop: '1rem',
                    paddingTop: '1rem',
                    borderTop: '1px solid #374151',
                  }}
                >
                  <h5 style={{ marginBottom: '0.5rem' }}>Add / regenerate leader</h5>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                      gap: '0.75rem',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <div>
                      <label style={{ display: 'block', marginBottom: 4 }}>First name</label>
                      <input
                        value={newLeader.first_name}
                        onChange={(e) =>
                          setNewLeader({ ...newLeader, first_name: e.target.value })
                        }
                        style={{
                          width: '100%',
                          padding: '0.4rem',
                          borderRadius: 6,
                          border: '1px solid #374151',
                          background: '#020617',
                          color: '#e5e7eb',
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', marginBottom: 4 }}>Last name</label>
                      <input
                        value={newLeader.last_name}
                        onChange={(e) =>
                          setNewLeader({ ...newLeader, last_name: e.target.value })
                        }
                        style={{
                          width: '100%',
                          padding: '0.4rem',
                          borderRadius: 6,
                          border: '1px solid #374151',
                          background: '#020617',
                          color: '#e5e7eb',
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', marginBottom: 4 }}>Email</label>
                      <input
                        type="email"
                        value={newLeader.email}
                        onChange={(e) =>
                          setNewLeader({ ...newLeader, email: e.target.value })
                        }
                        style={{
                          width: '100%',
                          padding: '0.4rem',
                          borderRadius: 6,
                          border: '1px solid #374151',
                          background: '#020617',
                          color: '#e5e7eb',
                        }}
                      />
                    </div>
                  </div>

                  <button
                    onClick={saveNewLeader}
                    disabled={leaderSaving}
                    style={{
                      padding: '0.4rem 0.9rem',
                      background: leaderSaving ? '#6b7280' : '#3b82f6',
                      border: 'none',
                      color: 'white',
                      borderRadius: 6,
                      cursor: leaderSaving ? 'default' : 'pointer',
                      fontSize: 14,
                    }}
                  >
                    {leaderSaving ? 'Saving...' : 'Create / reset leader login'}
                  </button>

                  {generatedLeaderPassword && (
                    <div
                      style={{
                        marginTop: '0.75rem',
                        padding: '0.75rem',
                        background: '#0f172a',
                        borderRadius: 6,
                      }}
                    >
                      <div style={{ fontSize: 13, color: '#9ca3af', marginBottom: 4 }}>
                        Newly generated leader password (copy now):
                      </div>
                      <div
                        style={{
                          fontFamily: 'monospace',
                          fontSize: 16,
                          letterSpacing: 1,
                        }}
                      >
                        {generatedLeaderPassword}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CompanyDetailsPage;
