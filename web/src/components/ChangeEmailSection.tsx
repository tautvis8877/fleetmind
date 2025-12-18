import React, { useState } from 'react';
import { changeEmail } from '../api/auth';

const ChangeEmailSection: React.FC = () => {
  const userJson =
    typeof window !== 'undefined' ? localStorage.getItem('currentUser') : null;
  const user = userJson ? JSON.parse(userJson) : null;

  const [currentPassword, setCurrentPassword] = useState('');
  const [newEmail, setNewEmail] = useState(user?.email ?? '');

  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!currentPassword.trim()) {
      setErrorMessage('Current password is required');
      return;
    }

    if (!newEmail.trim()) {
      setErrorMessage('New email is required');
      return;
    }

    if (!newEmail.includes('@') || newEmail.length < 5) {
      setErrorMessage('Please enter a valid email address');
      return;
    }

    setLoading(true);

    try {
      const result = await changeEmail(currentPassword, newEmail.trim());

      // atnaujinam currentUser localStorage, kad visur rodytų naują email
      if (user) {
        const updatedUser = { ...user, email: result.email };
        localStorage.setItem('currentUser', JSON.stringify(updatedUser));
      }

      setSuccessMessage('Email changed successfully!');
      setCurrentPassword('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to change email');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        background: '#1f2937',
        padding: '1.5rem',
        borderRadius: 8,
        maxWidth: 500,
        marginBottom: '2rem',
      }}
    >
      <h2 style={{ marginBottom: '1rem' }}>Change Email</h2>

      <div style={{ marginBottom: '0.75rem' }}>
        <label style={{ display: 'block', marginBottom: 4 }}>New email</label>
        <input
          type="email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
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
        <label style={{ display: 'block', marginBottom: 4 }}>Current password</label>
        <input
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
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

      {errorMessage && (
        <div style={{ color: '#ef4444', marginBottom: '0.75rem' }}>{errorMessage}</div>
      )}
      {successMessage && (
        <div style={{ color: '#10b981', marginBottom: '0.75rem' }}>
          {successMessage}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={loading}
        style={{
          padding: '0.5rem 1rem',
          background: loading ? '#6b7280' : '#3b82f6',
          border: 'none',
          color: 'white',
          borderRadius: 6,
          cursor: loading ? 'default' : 'pointer',
        }}
      >
        {loading ? 'Saving...' : 'Change Email'}
      </button>
    </div>
  );
};

export default ChangeEmailSection;
