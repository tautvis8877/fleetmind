import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const baseRoutes = Array.from({ length: 30 }, (_, i) => i + 1); // 1..30
const variantCount = 20; // iki 20 variantų

const weekdayCycle = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}

const RoutesPage: React.FC = () => {
  const [selectedRoute, setSelectedRoute] = useState<number>(1);
  const navigate = useNavigate();


  const routePrefix = useMemo(() => pad2(selectedRoute), [selectedRoute]);

const variants = useMemo(
  () =>
    Array.from({ length: variantCount }, (_, i) => {
      const index = i + 1;
      const code = `${routePrefix}${pad2(index)}`;

      // determine weekday from index
      const weekday = weekdayCycle[(index - 1) % 5]; // loops Monday–Friday

      return {
        index,
        code,
        label: weekday,
      };
    }),
  [routePrefix]
);

  return (
    <div
      style={{
        padding: '2rem',
        display: 'flex',
        gap: '2rem',
        height: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Kairė – baziniai maršrutai */}
      <div style={{ width: '35%' }}>
        <h1 style={{ marginBottom: '1rem' }}>Routes</h1>
        <p style={{ marginBottom: '0.75rem', fontSize: 13, color: '#9ca3af' }}>
          Pirmi du skaičiai – maršruto numeris (01..30), likę du – diena / variantas (01..20).
        </p>

        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#1e293b' }}>
            <tr>
              <th
                style={{
                  padding: 8,
                  borderBottom: '1px solid #334155',
                  textAlign: 'left',
                }}
              >
                Route
              </th>
              <th
                style={{
                  padding: 8,
                  borderBottom: '1px solid #334155',
                  textAlign: 'left',
                }}
              >
                Code prefix
              </th>
            </tr>
          </thead>
          <tbody>
            {baseRoutes.map((r) => {
              const prefix = pad2(r);
              const isSelected = r === selectedRoute;
              return (
                <tr
                  key={r}
                  style={{
                    background: isSelected ? '#0f172a' : '#020617',
                    cursor: 'pointer',
                  }}
                  onClick={() => setSelectedRoute(r)}
                >
                  <td style={{ padding: 8, borderBottom: '1px solid #111827' }}>
                    Route {r}
                  </td>
                  <td style={{ padding: 8, borderBottom: '1px solid #111827' }}>
                    {prefix}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Dešinė – pasirinkto maršruto variantai */}
      <div style={{ flex: 1 }}>
        <h2 style={{ marginBottom: '1rem' }}>
          Variants for Route {selectedRoute} ({routePrefix}XX)
        </h2>

        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#1e293b' }}>
            <tr>
              <th
                style={{
                  padding: 8,
                  borderBottom: '1px solid #334155',
                  textAlign: 'left',
                }}
              >
                Variant #
              </th>
              <th
                style={{
                  padding: 8,
                  borderBottom: '1px solid #334155',
                  textAlign: 'left',
                }}
              >
                Code
              </th>
              <th
                style={{
                  padding: 8,
                  borderBottom: '1px solid #334155',
                  textAlign: 'left',
                }}
              >
                Description
              </th>
            </tr>
          </thead>
          <tbody>
{variants.map((v) => (
  <tr
    key={v.code}
    style={{
      background: '#020617',
      cursor: 'pointer',
    }}
    onClick={() => navigate(`/routes/${v.code}`)}
  >
    <td style={{ padding: 8, borderBottom: '1px solid #111827' }}>
      {v.index}
    </td>
    <td style={{ padding: 8, borderBottom: '1px solid #111827' }}>
      <span
        style={{
          display: 'inline-block',
          padding: '0.15rem 0.45rem',
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 500,
          backgroundColor: 'rgba(59,130,246,0.15)',
          color: '#60a5fa',
        }}
      >
        {v.code}
      </span>
    </td>
    <td style={{ padding: 8, borderBottom: '1px solid #111827' }}>
      {v.label}
    </td>
  </tr>
))}
          </tbody>
        </table>

        <p
          style={{
            marginTop: '0.75rem',
            fontSize: 13,
            color: '#9ca3af',
          }}
        >
          Pvz.: Route {selectedRoute} pirmadienis – kodas {routePrefix}
          01, antradienis – {routePrefix}
          02 ir t. t.
        </p>
      </div>
    </div>
  );
};

export default RoutesPage;
