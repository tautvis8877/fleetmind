import React, { useEffect, useState } from 'react';
import type { DriverProfile } from '../api/drivers';
import { updateUser, generateUserPassword } from '../api/users';
import {
  getDriverProfile,
  saveDriverProfile,
} from '../api/driverProfiles';
import type { DriverProfileData } from '../api/driverProfiles';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  driver: DriverProfile | null;
  onSaved: () => void;
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.5rem',
  borderRadius: 6,
  border: '1px solid #374151',
  background: '#020617',
  color: 'white',
};

const textareaStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.5rem',
  borderRadius: 6,
  border: '1px solid #374151',
  background: '#020617',
  color: 'white',
};

const sectionTitleStyle: React.CSSProperties = {
  marginTop: '1.5rem',
  marginBottom: '0.5rem',
  fontSize: 16,
  fontWeight: 600,
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  marginBottom: 4,
};

const DriverEditModal: React.FC<Props> = ({ isOpen, onClose, driver, onSaved }) => {
  const [loading, setLoading] = useState(true);

  // USER fields
  const [firstName, setFirstName] = useState(driver?.first_name || '');
  const [lastName, setLastName] = useState(driver?.last_name || '');
  const [email, setEmail] = useState(driver?.email || '');
  const [isActive, setIsActive] = useState<boolean>(driver?.is_active ?? true);

  // PROFILE fields
  const [profile, setProfile] = useState<DriverProfileData | null>(null);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !driver) return;

    setLoading(true);
    setError(null);

    getDriverProfile(driver.user_id)
      .then((p) => {
        setProfile(p);
        setFirstName(driver.first_name);
        setLastName(driver.last_name);
        setEmail(driver.email);
        setIsActive(driver.is_active);
      })
      .catch(() => {
        setError('Failed to load driver profile');
      })
      .finally(() => setLoading(false));
  }, [isOpen, driver]);

  if (!isOpen || !driver) return null;

  const handleGeneratePassword = async () => {
    try {
      const res = await generateUserPassword(driver.user_id);
      setGeneratedPassword(res.password);
    } catch (err: any) {
      alert(err.message || 'Failed to generate password');
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Are you sure you want to delete driver ${driver.first_name}?`
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      const token = localStorage.getItem('accessToken') || '';

      await fetch(`${API_BASE_URL}/users/${driver.user_id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      onSaved();
      onClose();
    } catch (err: any) {
      alert('Failed to delete driver');
    } finally {
      setDeleting(false);
    }
  };

  const handleSave = async () => {
    if (!profile) return;
    if (!profile.license_number || !profile.license_expires_at) {
      alert('License number and license expiry are required.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      // update base user
      await updateUser(driver.user_id, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        is_active: isActive,
      });

      // update driver profile
      await saveDriverProfile(driver.user_id, {
        ...profile,
        user_id: driver.user_id,
      });

      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save driver');
    } finally {
      setSaving(false);
    }
  };

  const updateProfile = (field: keyof DriverProfileData, value: any) => {
    if (!profile) return;
    setProfile({ ...profile, [field]: value });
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
          boxShadow: '0 10px 25px rgba(0,0,0,0.6)',
        }}
      >
        <h2 style={{ marginBottom: '0.75rem' }}>Edit Driver</h2>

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

        {loading || !profile ? (
          <p>Loading profile...</p>
        ) : (
          <>
            {/* USER INFO */}
            <div style={sectionTitleStyle}>User info</div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>First name</label>
              <input
                style={inputStyle}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>Last name</label>
              <input
                style={inputStyle}
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>Email</label>
              <input
                style={inputStyle}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>Status</label>
              <select
                style={inputStyle}
                value={isActive ? 'true' : 'false'}
                onChange={(e) => setIsActive(e.target.value === 'true')}
              >
                <option value="true">Active</option>
                <option value="false">Disabled</option>
              </select>
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <button
                onClick={handleGeneratePassword}
                type="button"
                style={{
                  padding: '0.4rem 0.8rem',
                  borderRadius: 6,
                  border: 'none',
                  background: '#3b82f6',
                  color: 'white',
                  cursor: 'pointer',
                  fontSize: 14,
                }}
              >
                Generate new password
              </button>
              {generatedPassword && (
                <div style={{ marginTop: 6, fontSize: 13 }}>
                  <span style={{ color: '#9ca3af' }}>New password: </span>
                  <span style={{ fontFamily: 'monospace' }}>
                    {generatedPassword}
                  </span>
                </div>
              )}
            </div>

            {/* DRIVER PROFILE */}
            <div style={sectionTitleStyle}>Driver profile</div>

            {/* Photo URL (paprastas variantas – vėliau galima daryti realų upload) */}
            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>Photo URL (optional)</label>
              <input
                style={inputStyle}
                placeholder="https://..."
                value={(profile as any).photo_url || ''}
                onChange={(e) =>
                  updateProfile('other_permissions', {
                    ...(profile.other_permissions || {}),
                    photo_url: e.target.value || null,
                  })
                }
              />
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>License number *</label>
              <input
                style={inputStyle}
                value={profile.license_number || ''}
                onChange={(e) =>
                  updateProfile('license_number', e.target.value)
                }
              />
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>License expires at *</label>
              <input
                style={inputStyle}
                type="date"
                value={
                  profile.license_expires_at
                    ? profile.license_expires_at.slice(0, 10)
                    : ''
                }
                onChange={(e) =>
                  updateProfile('license_expires_at', e.target.value)
                }
              />
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>Code95 number</label>
              <input
                style={inputStyle}
                value={profile.code95_number || ''}
                onChange={(e) =>
                  updateProfile('code95_number', e.target.value)
                }
              />
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>Code95 expires at</label>
              <input
                style={inputStyle}
                type="date"
                value={
                  profile.code95_expires_at
                    ? profile.code95_expires_at.slice(0, 10)
                    : ''
                }
                onChange={(e) =>
                  updateProfile('code95_expires_at', e.target.value)
                }
              />
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>
                <input
                  type="checkbox"
                  checked={profile.has_crane_permit || false}
                  onChange={(e) =>
                    updateProfile('has_crane_permit', e.target.checked)
                  }
                  style={{ marginRight: 6 }}
                />
                Has crane permit
              </label>
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>
                <input
                  type="checkbox"
                  checked={profile.has_mechanic_permit || false}
                  onChange={(e) =>
                    updateProfile('has_mechanic_permit', e.target.checked)
                  }
                  style={{ marginRight: 6 }}
                />
                Has mechanic permit
              </label>
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>Medical check expires at</label>
              <input
                style={inputStyle}
                type="date"
                value={
                  profile.medical_check_expires_at
                    ? profile.medical_check_expires_at.slice(0, 10)
                    : ''
                }
                onChange={(e) =>
                  updateProfile('medical_check_expires_at', e.target.value)
                }
              />
            </div>

            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>Notes</label>
              <textarea
                style={textareaStyle}
                rows={3}
                value={profile.notes || ''}
                onChange={(e) => updateProfile('notes', e.target.value)}
              />
            </div>

            {/* Other permissions raw JSON (advanced opcija) */}
            <div style={{ marginBottom: '0.75rem' }}>
              <label style={labelStyle}>Other permissions (JSON, optional)</label>
              <textarea
                style={textareaStyle}
                rows={3}
                value={
                  profile.other_permissions
                    ? JSON.stringify(profile.other_permissions, null, 2)
                    : ''
                }
                onChange={(e) => {
                  try {
                    const parsed = e.target.value
                      ? JSON.parse(e.target.value)
                      : null;
                    updateProfile('other_permissions', parsed);
                  } catch {
                    // ignoruojam neteisingą JSON
                  }
                }}
              />
            </div>

            {/* Buttons */}
            <div
              style={{
                marginTop: '1.5rem',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <button
                onClick={handleDelete}
                disabled={deleting}
                style={{
                  padding: '0.45rem 0.9rem',
                  background: '#b91c1c',
                  border: 'none',
                  color: 'white',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>

              <div>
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
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  style={{
                    padding: '0.45rem 0.9rem',
                    background: '#10b981',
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
          </>
        )}
      </div>
    </div>
  );
};

export default DriverEditModal;
