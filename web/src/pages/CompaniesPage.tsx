import React, { useEffect, useState } from 'react';
import { getCompanies, createCompany } from '../api/companies';

const CompaniesPage: React.FC = () => {
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [newCompany, setNewCompany] = useState({
    name: '',
    slug: '',
    country: '',
    timezone: '',
    language: '',
    billing_email: '',
  });

  async function load() {
    setLoading(true);
    try {
      const data = await getCompanies();
      setCompanies(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    await createCompany(newCompany);
    setShowCreate(false);
    load();
  };

  return (
    <div style={{ padding: '2rem' }}>
      <h1 style={{ marginBottom: '1.5rem' }}>Companies</h1>

      <button
        style={{
          padding: '0.5rem 1rem',
          background: '#3b82f6',
          border: 'none',
          color: 'white',
          borderRadius: 6,
          marginBottom: '1.5rem',
          cursor: 'pointer',
        }}
        onClick={() => setShowCreate(true)}
      >
        + Create Company
      </button>

      {loading ? (
        <p>Loading...</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#1e293b' }}>
            <tr>
              <th style={{ padding: 10, borderBottom: '1px solid #334155' }}>Name</th>
              <th style={{ padding: 10, borderBottom: '1px solid #334155' }}>Country</th>
              <th style={{ padding: 10, borderBottom: '1px solid #334155' }}>Timezone</th>
              <th style={{ padding: 10, borderBottom: '1px solid #334155' }}>Active</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((c) => (
<tr
  key={c.org_id}
  onClick={() => (window.location.href = `/companies/${c.org_id}`)}
  style={{
    cursor: 'pointer',
    background: '#0f172a',
  }}
  onMouseEnter={(e) => (e.currentTarget.style.background = '#1e293b')}
  onMouseLeave={(e) => (e.currentTarget.style.background = '#0f172a')}
>
  <td style={{ padding: 10 }}>{c.name}</td>
  <td style={{ padding: 10 }}>{c.country}</td>
  <td style={{ padding: 10 }}>{c.timezone}</td>
  <td style={{ padding: 10 }}>{c.is_active ? 'Yes' : 'No'}</td>
</tr>
            ))}
          </tbody>
        </table>
      )}

      {showCreate && (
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
              background: '#fff',
              padding: '2rem',
              width: 450,
              borderRadius: 8,
              color: '#000',
            }}
          >
            <h2>Create Company</h2>

            {Object.keys(newCompany).map((key) => (
              <div key={key} style={{ marginBottom: '0.8rem' }}>
                <label style={{ display: 'block', marginBottom: 4 }}>{key}</label>
                <input
                  style={{
                    width: '100%',
                    padding: '0.5rem',
                    border: '1px solid #ccc',
                    borderRadius: 6,
                  }}
                  value={(newCompany as any)[key]}
                  onChange={(e) =>
                    setNewCompany({ ...newCompany, [key]: e.target.value })
                  }
                />
              </div>
            ))}

            <button
              onClick={create}
              style={{
                marginTop: '1rem',
                padding: '0.5rem 1rem',
                background: '#10b981',
                border: 'none',
                color: 'white',
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              Create
            </button>

            <button
              onClick={() => setShowCreate(false)}
              style={{
                marginLeft: '1rem',
                padding: '0.5rem 1rem',
                background: '#ef4444',
                border: 'none',
                color: 'white',
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompaniesPage;
