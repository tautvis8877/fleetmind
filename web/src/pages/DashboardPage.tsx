import React from 'react';

const DashboardPage: React.FC = () => {
  const userJson = localStorage.getItem('currentUser');
  const user = userJson ? JSON.parse(userJson) : null;

  return (
    <div style={{ padding: '2rem' }}>
      <h1>Dashboard</h1>
      {user && (
        <p>
          Logged in as <strong>{user.first_name} {user.last_name}</strong> ({user.email})
        </p>
      )}
    </div>
  );
};

export default DashboardPage;
