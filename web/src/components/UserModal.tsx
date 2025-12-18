import React, { useEffect, useState } from 'react';
import { createUser, updateUser, generateUserPassword } from '../api/users';
import type { OrgUser, UserRole } from '../api/users';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user: OrgUser | null;
  orgId: string;
  onSaved: () => void;
}

const roleOptions: UserRole[] = ['admin', 'leader', 'driver', 'assistant'];
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

const UserModal: React.FC<Props> = ({ isOpen, onClose, user, orgId, onSaved }) => {
  const isEdit = !!user;

  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [role, setRole] = useState<UserRole | ''>((user?.role as UserRole) || '');
  const [isActive, setIsActive] = useState<boolean>(user?.is_active ?? true);

  const [saving, setSaving] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name);
      setLastName(user.last_name);
      setEmail(user.email);
      setRole((user.role as UserRole) || '');
      setIsActive(user.is_active);
    } else {
      setFirstName('');
      setLastName('');
      setEmail('');
      setRole('');
      setIsActive(true);
    }
    setGeneratedPassword(null);
  }, [user, isOpen]);

  if (!isOpen) return null;

  const close = () => {
    if (!saving && !deleting) onClose();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (!firstName.trim() || !lastName.trim() || !email.trim() || !role) {
        alert('All fields are required');
        setSaving(false);
        return;
      }

      if (!email.includes('@')) {
        alert('Invalid email');
        setSaving(false);
        return;
      }

      if (isEdit && user) {
await updateUser(user.user_id, {
  first_name: firstName.trim(),
  last_name: lastName.trim(),
  email: email.trim(),
  role,
  is_active: isActive,
});

onSaved();
close();
      } else {
        const created = await createUser({
          org_id: orgId,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim(),
          role,
          is_active: isActive,
        });

        setGeneratedPassword(created.password || null);
        onSaved();
      }
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to save user');
    } finally {
      setSaving(false);
    }
  };

  const handleGeneratePassword = async () => {
    if (!user) {
      alert('Cannot generate password before user is created.');
      return;
    }

    setPwdLoading(true);
    try {
      const res = await generateUserPassword(user.user_id);
      setGeneratedPassword(res.password);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to generate password');
    } finally {
      setPwdLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!user) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete user "${user.first_name} ${user.last_name}"?`
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      const token = localStorage.getItem('accessToken') || '';
      const res = await fetch(`${API_BASE_URL}/users/${user.user_id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error('Failed to delete user');

      onSaved();
      close();
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to delete user');
    } finally {
      setDeleting(false);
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
        }}
      >
        <h2>{isEdit ? 'Edit User' : 'Create User'}</h2>

        {/* First name */}
        <div style={{ marginBottom: '0.75rem' }}>
          <label>First name</label>
          <input
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            style={{ width: '100%', padding: '0.5rem' }}
          />
        </div>

        {/* Last name */}
        <div style={{ marginBottom: '0.75rem' }}>
          <label>Last name</label>
          <input
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            style={{ width: '100%', padding: '0.5rem' }}
          />
        </div>

        {/* Email */}
        <div style={{ marginBottom: '0.75rem' }}>
          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ width: '100%', padding: '0.5rem' }}
          />
        </div>

        {/* Role */}
        <div style={{ marginBottom: '0.75rem' }}>
          <label>Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            style={{ width: '100%', padding: '0.5rem' }}
          >
            <option value="">Select role</option>
            {roleOptions.map((r) => (
              <option key={r} value={r}>
                {r.charAt(0).toUpperCase() + r.slice(1)}
              </option>
            ))}
          </select>
        </div>

        {/* Status */}
        <div style={{ marginBottom: '0.75rem' }}>
          <label>Status</label>
          <select
            value={isActive ? 'true' : 'false'}
            onChange={(e) => setIsActive(e.target.value === 'true')}
            style={{ width: '100%', padding: '0.5rem' }}
          >
            <option value="true">Active</option>
            <option value="false">Disabled</option>
          </select>
        </div>

        {/* Generate password */}
        {isEdit && (
          <div style={{ marginBottom: '1rem' }}>
            <button onClick={handleGeneratePassword} disabled={pwdLoading}>
              {pwdLoading ? 'Generating...' : 'Generate new password'}
            </button>

            {generatedPassword && (
              <div style={{ marginTop: '0.5rem' }}>
                <strong>{generatedPassword}</strong>
              </div>
            )}
          </div>
        )}

        {/* Buttons */}
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          {isEdit && (
            <button
              onClick={handleDelete}
              disabled={deleting}
              style={{ background: '#b91c1c', color: 'white' }}
            >
              {deleting ? 'Deleting...' : 'Delete user'}
            </button>
          )}

          <div style={{ marginLeft: 'auto' }}>
            <button onClick={close} style={{ marginRight: '0.5rem' }}>
              Cancel
            </button>
            <button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserModal;
