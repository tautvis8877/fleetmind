import React, { useEffect, useState } from 'react';
import { createDriver } from '../api/drivers';

interface DriverModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  departmentId: string;
  onCreated: () => void;
}

const DriverModal: React.FC<DriverModalProps> = ({
  isOpen,
  onClose,
  orgId,
  departmentId,
  onCreated,
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      // Reset form kiekvieną kartą atidarius modalą
      setFirstName('');
      setLastName('');
      setEmail('');
      setPassword(null);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setError(null);

    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('All fields are required.');
      return;
    }

    if (!email.includes('@')) {
      setError('Invalid email address.');
      return;
    }

    setSaving(true);
    try {
      const res = await createDriver({
        org_id: orgId,
        department_id: departmentId,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
      });

      setPassword(res.password || null);
      onCreated();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to create driver');
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (!saving) {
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
          width: 500,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#1f2937',
          padding: '1.5rem',
          borderRadius: 8,
          boxShadow: '0 10px 25px rgba(0,0,0,0.6)',
        }}
      >
        <h2 style={{ marginBottom: '1rem' }}>Create Driver</h2>

        {error && (
          <div
            style={{
              background: '#7f1d1d',
              color: 'white',
              padding: '0.5rem 0.75rem',
              borderRadius: 6,
              marginBottom: '0.75rem',
              fontSize: 14,
            }}
          >
            {error}
          </div>
        )}

        {/* First name */}
        <div style={{ marginBottom: '0.75rem' }}>
          <label>First name</label>
          <input
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            style={{
              width: '100%',
              padding: '0.5rem',
              borderRadius: 6,
              border: '1px solid #374151',
              background: '#020617',
              color: 'white',
            }}
          />
        </div>

        {/* Last name */}
        <div style={{ marginBottom: '0.75rem' }}>
          <label>Last name</label>
          <input
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            style={{
              width: '100%',
              padding: '0.5rem',
              borderRadius: 6,
              border: '1px solid #374151',
              background: '#020617',
              color: 'white',
            }}
          />
        </div>

        {/* Email */}
        <div style={{ marginBottom: '0.75rem' }}>
          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{
              width: '100%',
              padding: '0.5rem',
              borderRadius: 6,
              border: '1px solid #374151',
              background: '#020617',
              color: 'white',
            }}
          />
        </div>

        {/* Generated password */}
        {password && (
          <div
            style={{
              marginTop: '0.75rem',
              marginBottom: '0.75rem',
              padding: '0.75rem',
              background: '#0f172a',
              borderRadius: 6,
            }}
          >
            <div style={{ fontSize: 13, color: '#9ca3af' }}>
              Driver initial password (copy now):
            </div>
            <div
              style={{
                fontFamily: 'monospace',
                fontSize: 16,
                marginTop: 4,
              }}
            >
              {password}
            </div>
          </div>
        )}

        {/* Buttons */}
        <div
          style={{
            marginTop: '1rem',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <button
            onClick={handleClose}
            disabled={saving}
            style={{
              padding: '0.45rem 0.9rem',
              background: '#6b7280',
              border: 'none',
              color: 'white',
              borderRadius: 6,
              marginRight: 8,
              cursor: 'pointer',
            }}
          >
            Close
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: '0.45rem 0.9rem',
              background: saving ? '#6b7280' : '#10b981',
              border: 'none',
              color: 'white',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DriverModal;
