import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

interface MenuItem {
  path: string;
  label: string;
}

const Sidebar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const userJson =
    typeof window !== 'undefined' ? localStorage.getItem('currentUser') : null;
  const user = userJson ? JSON.parse(userJson) : null;

  const isOwner = user?.is_super_admin === true;
  const orgId: string | null = user?.org_id ?? null;

  const ownerMenuItems: MenuItem[] = [
    { path: '/dashboard', label: 'Dashboard' },
    { path: '/companies', label: 'Companies' },
    { path: '/departments', label: 'Departments' },
    { path: '/users', label: 'Users' },
    { path: '/settings', label: 'Settings' },
    { path: '/notifications', label: 'Notifications' },
  ];

  const companyMenuItems: MenuItem[] = orgId
    ? [
        // kol kas abu rodo tą patį puslapį, vėliau galėsim išskaidyti į atskirą dashboardą
        { path: `/companies/${orgId}`, label: 'Dashboard' },
        { path: `/companies/${orgId}`, label: 'Company Settings' },
        { path: `/companies/${orgId}#departments`, label: 'Departments' },
        { path: '/users', label: 'Users' },
      ]
    : [];

  const operationsMenuItems: MenuItem[] = [
    { path: '/driver-profiles', label: 'Driver Profiles' },
    { path: '/vehicles', label: 'Vehicles' },
    { path: '/vehicle-checks', label: 'Vehicle Checks' },
    { path: '/routes', label: 'Routes' },
    { path: '/daily-assignments', label: 'Daily Assignments' },
    { path: '/projects', label: 'Projects' },
    { path: '/tasks', label: 'Tasks' },
    { path: '/extra-requests', label: 'Extra Requests' },
    { path: '/messages', label: 'Messages' },
    { path: '/notifications', label: 'Notifications' },
    { path: '/gps', label: 'GPS / Live Map' },
  ];

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('currentUser');
    navigate('/login');
  };

  const renderMenuSection = (title: string, items: MenuItem[]) => (
    <div style={{ marginBottom: '1.5rem' }}>
      <div
        style={{
          fontSize: 12,
          textTransform: 'uppercase',
          letterSpacing: 1,
          color: '#6b7280',
          padding: '0 1.5rem',
          marginBottom: 6,
        }}
      >
        {title}
      </div>
      {items.map((item) => {
        const active =
          item.path === '/'
            ? location.pathname === '/'
            : location.pathname === item.path ||
              location.pathname.startsWith(item.path);

        return (
          <Link
            key={item.path}
            to={item.path}
            style={{
              display: 'block',
              padding: '0.6rem 1.5rem',
              textDecoration: 'none',
              color: active ? '#fff' : '#9ca3af',
              background: active ? '#1f2937' : 'transparent',
              fontWeight: active ? 600 : 400,
              fontSize: 14,
            }}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ padding: '1.5rem', fontWeight: 700, fontSize: 18 }}>
        FleetMind
      </div>

      <nav style={{ flex: 1, overflowY: 'auto' }}>
        {isOwner && renderMenuSection('Owner', ownerMenuItems)}

        {!isOwner && companyMenuItems.length > 0 &&
          renderMenuSection('Company', companyMenuItems)}

        {renderMenuSection('Operations', operationsMenuItems)}
      </nav>

      <div style={{ padding: '1.5rem' }}>
        <button
          onClick={handleLogout}
          style={{
            width: '100%',
            padding: '0.5rem 0.75rem',
            borderRadius: 6,
            border: '1px solid #374151',
            background: '#0f172a',
            color: '#e5e7eb',
            cursor: 'pointer',
          }}
        >
          Logout
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
