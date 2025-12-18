import React, { useEffect, useState } from 'react';

export interface RoutePoint {
  id: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  matavfall: boolean;
  restavfall: boolean;
  papir: boolean;
  glass: boolean;
  hageavfall: boolean;
}

interface Props {
  isOpen: boolean;
  point: RoutePoint | null;
  onClose: () => void;
  onSave: (updated: RoutePoint) => void;
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.5rem',
  borderRadius: 6,
  border: '1px solid #374151',
  background: '#020617',
  color: 'white',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  marginBottom: 4,
};

const RoutePointModal: React.FC<Props> = ({ isOpen, point, onClose, onSave }) => {
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const [matavfall, setMatavfall] = useState(false);
  const [restavfall, setRestavfall] = useState(false);
  const [papir, setPapir] = useState(false);
  const [glass, setGlass] = useState(false);
  const [hageavfall, setHageavfall] = useState(false);

  useEffect(() => {
    if (!isOpen || !point) return;

    setAddress(point.address || '');
    setLatitude(
      point.latitude !== null && point.latitude !== undefined
        ? String(point.latitude)
        : ''
    );
    setLongitude(
      point.longitude !== null && point.longitude !== undefined
        ? String(point.longitude)
        : ''
    );
    setMatavfall(point.matavfall);
    setRestavfall(point.restavfall);
    setPapir(point.papir);
    setGlass(point.glass);
    setHageavfall(point.hageavfall);
  }, [isOpen, point]);

  if (!isOpen || !point) return null;

  const handleSave = () => {
    const lat = latitude ? Number(latitude) : null;
    const lng = longitude ? Number(longitude) : null;

    onSave({
      ...point,
      address: address.trim(),
      latitude: isNaN(lat as any) ? null : lat,
      longitude: isNaN(lng as any) ? null : lng,
      matavfall,
      restavfall,
      papir,
      glass,
      hageavfall,
    });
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
          width: 600,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#1f2937',
          padding: '1.5rem',
          borderRadius: 8,
          boxShadow: '0 10px 25px rgba(0,0,0,0.6)',
        }}
      >
        <h2 style={{ marginBottom: '0.75rem' }}>Edit point #{point.id}</h2>

        <div style={{ marginBottom: '0.75rem' }}>
          <label style={labelStyle}>Address</label>
          <input
            style={inputStyle}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.75rem' }}>
          <div style={{ flex: 1 }}>
            <label style={labelStyle}>Latitude</label>
            <input
              style={inputStyle}
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="59.123456"
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={labelStyle}>Longitude</label>
            <input
              style={inputStyle}
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="10.123456"
            />
          </div>
        </div>

        <div
          style={{
            marginBottom: '0.75rem',
            padding: '0.75rem',
            borderRadius: 6,
            background: '#020617',
            border: '1px solid #374151',
          }}
        >
          <div style={{ fontSize: 13, marginBottom: 6 }}>Container types</div>
          <label style={{ display: 'block', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={matavfall}
              onChange={(e) => setMatavfall(e.target.checked)}
              style={{ marginRight: 6 }}
            />
            matavfall
          </label>
          <label style={{ display: 'block', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={restavfall}
              onChange={(e) => setRestavfall(e.target.checked)}
              style={{ marginRight: 6 }}
            />
            restavfall
          </label>
          <label style={{ display: 'block', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={papir}
              onChange={(e) => setPapir(e.target.checked)}
              style={{ marginRight: 6 }}
            />
            papir
          </label>
          <label style={{ display: 'block', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={glass}
              onChange={(e) => setGlass(e.target.checked)}
              style={{ marginRight: 6 }}
            />
            glass
          </label>
          <label style={{ display: 'block', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={hageavfall}
              onChange={(e) => setHageavfall(e.target.checked)}
              style={{ marginRight: 6 }}
            />
            hageavfall
          </label>
        </div>

        <div
          style={{
            marginTop: '1.5rem',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.5rem',
          }}
        >
          <button
            onClick={onClose}
            style={{
              padding: '0.45rem 0.9rem',
              background: '#6b7280',
              border: 'none',
              color: 'white',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            style={{
              padding: '0.45rem 0.9rem',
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
  );
};

export default RoutePointModal;
