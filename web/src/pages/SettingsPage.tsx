import React from 'react';
import ChangePasswordSection from '../components/ChangePasswordSection';
import ChangeEmailSection from '../components/ChangeEmailSection';

const SettingsPage: React.FC = () => {
  const userJson =
    typeof window !== 'undefined' ? localStorage.getItem('currentUser') : null;
  const user = userJson ? JSON.parse(userJson) : null;

  return (
    <div style={{ padding: '2rem' }}>
      <h1 style={{ marginBottom: '1.5rem' }}>Settings</h1>

      {/* Basic user info */}
      <div
        style={{
          background: '#1f2937',
          padding: '1.5rem',
          borderRadius: 8,
          maxWidth: 500,
          marginBottom: '2rem',
        }}
      >
        <h2 style={{ marginBottom: '1rem' }}>Profile</h2>

        {user && (
          <div style={{ lineHeight: '1.8' }}>
            <div>
              <strong>Name:</strong> {user.first_name} {user.last_name}
            </div>
            <div>
              <strong>Email:</strong> {user.email}
            </div>
            {user.is_super_admin && (
              <div>
                <strong>Role:</strong> System Owner
              </div>
            )}
          </div>
        )}
      </div>

      {/* Change email */}
      <ChangeEmailSection />

      {/* Change password */}
      <ChangePasswordSection />
    </div>
  );
};

export default SettingsPage;
