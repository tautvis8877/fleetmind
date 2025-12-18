import React from 'react';
import Sidebar from '../components/Sidebar';

const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        background: '#020617', // labai tamsus bendras fonas
      }}
    >
      {/* Sidebar */}
      <div
        style={{
          width: 240,
          background: '#020617',
          color: '#e5e7eb',
          borderRight: '1px solid #1f2937',
        }}
      >
        <Sidebar />
      </div>

      {/* Content */}
      <div
        style={{
          flex: 1,
          background: '#0f172a', // melsvas, šiek tiek šviesesnis už sidebar
          padding: '2rem',
          overflowY: 'auto',
          boxSizing: 'border-box',
          color: '#e5e7eb',
        }}
      >
        {children}
      </div>
    </div>
  );
};

export default AppLayout;
