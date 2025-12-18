import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { naturalCompare } from '../utils/sort';

const API_BASE_URL =
  (import.meta as any).env?.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

// SLUGAS → ORG / DEPT
const KIOSK_SLUG_CONFIG: Record<
  string,
  { orgId: string; departmentId: string }
> = {
  'NORDREN-FOLLO-1': {
    orgId: '95a437e7-787a-49c2-a255-27ad79a64eba', // Nordren
    departmentId: '85679172-da38-440f-9f54-929bcd8afbf0', // NordrenFollo
  },
  // jei reikės kitų TV / departamentų – įdėsi papildomų įrašų
};

function authHeaders() {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('accessToken')
      : null;

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

interface RouteDef {
  route_id: string;
  route_number: number | null;
  label: string;
}

interface SimpleUser {
  user_id: string;
  first_name: string;
  last_name: string;
  role?: string;
  department_id?: string | null;
}

interface Vehicle {
  vehicle_id: string;
  org_id?: string;
  primary_department_id?: string | null;
  internal_code?: string | null;
  plate_number?: string | null;
}

interface KioskRow {
  id: string;
  route_id: string | null;
  driver_id: string | null;
  helper_id: string | null;
  vehicle_id: string | null;
}

const PublicKioskPage: React.FC = () => {
  const params = useParams();

  // paimam bet kurį route param (nes kelias gal būti :slug, :kioskId ir t.t.)
  const slugFromPath =
    (params as any).slug ||
    (params as any).kioskId ||
    (params as any).id ||
    Object.values(params)[0] ||
    null;

  const [orgId, setOrgId] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [workDate, setWorkDate] = useState<string>(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });

  const [routes, setRoutes] = useState<RouteDef[]>([]);
  const [users, setUsers] = useState<SimpleUser[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [rows, setRows] = useState<KioskRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 1) org/dept iš URL, slug arba currentUser
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const searchParams = new URLSearchParams(window.location.search);
      const orgFromUrl = searchParams.get('org_id') || searchParams.get('orgId');
      const depFromUrl =
        searchParams.get('department_id') || searchParams.get('departmentId');

      let effectiveOrgId = orgFromUrl;
      let effectiveDeptId = depFromUrl;

      // Mėginam mapint slug → org/dept
      if ((!effectiveOrgId || !effectiveDeptId) && slugFromPath) {
        const cfg = KIOSK_SLUG_CONFIG[slugFromPath];
        if (cfg) {
          effectiveOrgId = cfg.orgId;
          effectiveDeptId = cfg.departmentId;
        }
      }

      // Jei vis dar trūksta – bandome iš currentUser (naudinga desktop'ui)
      if (!effectiveOrgId || !effectiveDeptId) {
        const currentUserRaw = localStorage.getItem('currentUser');
        if (currentUserRaw) {
          try {
            const u = JSON.parse(currentUserRaw);
            if (!effectiveOrgId && u.org_id) {
              effectiveOrgId = u.org_id;
            }
            if (!effectiveDeptId) {
              effectiveDeptId =
                u.department_id ||
                u.departmentId ||
                u.department?.department_id ||
                u.department?.id ||
                null;
            }
          } catch (err) {
            console.error('Failed to parse currentUser for kiosk', err);
          }
        }
      }

      setOrgId(effectiveOrgId || null);
      setDepartmentId(effectiveDeptId || null);

      const dateParam = searchParams.get('date');
      if (dateParam) {
        setWorkDate(dateParam);
      }
    } catch (err) {
      console.error('Failed to parse kiosk URL params', err);
    }
  }, [slugFromPath]);

  // 2) users + vehicles + routes + daily assignments
  useEffect(() => {
    const loadData = async () => {
      if (!orgId || !departmentId) {
        setLoading(false);
        setError('Missing org_id or department_id for kiosk view.');
        setRows([]);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // USERS
        const usersRes = await fetch(
          `${API_BASE_URL}/users?org_id=${encodeURIComponent(orgId)}`,
          { headers: authHeaders() },
        );
        if (!usersRes.ok) {
          const text = await usersRes.text().catch(() => '');
          throw new Error(
            `Failed to load users: ${usersRes.status} ${usersRes.statusText} ${text}`,
          );
        }
        const usersData: SimpleUser[] = await usersRes.json();
        const deptUsers = usersData.filter(
          (u) =>
            !u.department_id ||
            u.department_id === departmentId,
        );
        setUsers(deptUsers);

        // VEHICLES
        const vehiclesRes = await fetch(
          `${API_BASE_URL}/vehicles?org_id=${encodeURIComponent(orgId)}`,
          { headers: authHeaders() },
        );
        if (!vehiclesRes.ok) {
          const text = await vehiclesRes.text().catch(() => '');
          throw new Error(
            `Failed to load vehicles: ${vehiclesRes.status} ${vehiclesRes.statusText} ${text}`,
          );
        }
        const vehiclesData: Vehicle[] = await vehiclesRes.json();
        const deptVehicles = vehiclesData.filter(
          (v) =>
            !v.primary_department_id ||
            v.primary_department_id === departmentId,
        );
        setVehicles(deptVehicles);

        // ROUTES
        const routesRes = await fetch(
          `${API_BASE_URL}/routes?org_id=${encodeURIComponent(orgId)}`,
          { headers: authHeaders() },
        );
        if (!routesRes.ok) {
          const text = await routesRes.text().catch(() => '');
          throw new Error(
            `Failed to load routes: ${routesRes.status} ${routesRes.statusText} ${text}`,
          );
        }
        const routesData: any[] = await routesRes.json();
        const mappedRoutes: RouteDef[] = routesData.map((r) => {
          const id = r.route_id || r.id;
          let num: number | null = null;
          if (r.route_number !== undefined && r.route_number !== null) {
            num = Number(r.route_number);
          }
          const label =
            num !== null
              ? `Rute ${num}`
              : r.name || r.route_name || r.route_code || id || 'Route';

          return {
            route_id: id,
            route_number: num,
            label,
          };
        });

        mappedRoutes.sort((a, b) =>
          naturalCompare(
            a.route_number !== null ? a.route_number : a.label,
            b.route_number !== null ? b.route_number : b.label,
          ),
        );
        setRoutes(mappedRoutes);

        const routeSortMap = new Map<string, string | number>();
        mappedRoutes.forEach((r) => {
          if (!r.route_id) return;
          const key =
            r.route_number !== null && r.route_number !== undefined
              ? r.route_number
              : r.label;
          routeSortMap.set(r.route_id, key);
        });

        const sortRowsByRoute = (rowsToSort: KioskRow[]): KioskRow[] =>
          [...rowsToSort].sort((a, b) => {
            const aKey =
              (a.route_id && routeSortMap.get(a.route_id)) ??
              Number.MAX_SAFE_INTEGER;
            const bKey =
              (b.route_id && routeSortMap.get(b.route_id)) ??
              Number.MAX_SAFE_INTEGER;
            return naturalCompare(aKey, bKey);
          });

        // DAILY ASSIGNMENTS (gaunam ID'us)
        const assUrl = `${API_BASE_URL}/daily-assignments?org_id=${encodeURIComponent(
          orgId,
        )}&department_id=${encodeURIComponent(
          departmentId,
        )}&work_date=${workDate}`;

        const assRes = await fetch(assUrl, { headers: authHeaders() });
        if (!assRes.ok) {
          if (assRes.status === 404) {
            // nėra jokiu assignmentų – rodom tik tuščią sąrašą
            setRows(
              mappedRoutes.map((r) => ({
                id: `auto-${r.route_id}`,
                route_id: r.route_id,
                driver_id: null,
                helper_id: null,
                vehicle_id: null,
              })),
            );
          } else {
            const text = await assRes.text().catch(() => '');
            throw new Error(
              `Failed to load assignments: ${assRes.status} ${assRes.statusText} ${text}`,
            );
          }
        } else {
          const data: any[] = await assRes.json();
          const mappedRows: KioskRow[] = data.map((d, idx) => ({
            id: d.id || `row-${idx + 1}`,
            route_id: d.route_id || null,
            driver_id: d.driver_id || null,
            helper_id: d.helper_id || null,
            vehicle_id: d.vehicle_id || null,
          }));

          const existingRouteIds = new Set(
            mappedRows
              .map((r) => r.route_id)
              .filter((v): v is string => !!v),
          );

          const augmentedRows: KioskRow[] = [...mappedRows];
          mappedRoutes.forEach((r) => {
            if (!r.route_id) return;
            if (!existingRouteIds.has(r.route_id)) {
              augmentedRows.push({
                id: `auto-${r.route_id}`,
                route_id: r.route_id,
                driver_id: null,
                helper_id: null,
                vehicle_id: null,
              });
            }
          });

          setRows(sortRowsByRoute(augmentedRows));
        }
      } catch (err: any) {
        console.error(err);
        setError(err.message || 'Failed to load kiosk data');
        setRows([]);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [orgId, departmentId, workDate]);

  const getRouteLabel = (routeId: string | null): string => {
    if (!routeId) return '-';
    const r = routes.find((rt) => rt.route_id === routeId);
    if (!r) return '-';
    if (r.route_number !== null && r.route_number !== undefined) {
      return `Rute ${r.route_number}`;
    }
    return r.label;
  };

  const getUserName = (userId: string | null): string => {
    if (!userId) return '–';
    const u = users.find((x) => x.user_id === userId);
    if (!u) return '–';
    return `${u.first_name} ${u.last_name}`;
  };

  const getVehicleLabel = (vehicleId: string | null): string => {
    if (!vehicleId) return '–';
    const v = vehicles.find((x) => x.vehicle_id === vehicleId);
    if (!v) return '–';
    if (v.plate_number && v.internal_code) {
      return `${v.plate_number} – ${v.internal_code}`;
    }
    return v.plate_number || v.internal_code || 'Vehicle';
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#020617',
        color: '#e5e7eb',
        padding: '1.5rem',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}
      >
        <header
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div>
            <h1
              style={{
                fontSize: '1.75rem',
                fontWeight: 600,
                margin: 0,
              }}
            >
              Today&apos;s assignments
            </h1>
            <div
              style={{
                fontSize: 14,
                opacity: 0.8,
                marginTop: 4,
              }}
            >
              Date: {workDate}
            </div>
          </div>

          <div
            style={{
              textAlign: 'right',
              fontSize: 13,
              opacity: 0.8,
            }}
          >
            <div>FleetMind kiosk view</div>
            {orgId && <div style={{ marginTop: 2 }}>Org: {orgId}</div>}
            {departmentId && (
              <div style={{ marginTop: 2 }}>Dept: {departmentId}</div>
            )}
          </div>
        </header>

        {error && (
          <div
            style={{
              background: '#7f1d1d',
              color: 'white',
              padding: '0.6rem 0.9rem',
              borderRadius: 8,
              fontSize: 14,
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ marginTop: '2rem', fontSize: 18 }}>Loading…</div>
        ) : rows.length === 0 ? (
          <div style={{ marginTop: '2rem', fontSize: 18 }}>
            No assignments for this day.
          </div>
        ) : (
          <div
            style={{
              flex: 1,
              overflow: 'hidden',
              borderRadius: 12,
              border: '1px solid #111827',
              background: '#020617',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ overflow: 'auto' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  minWidth: 700,
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: '#111827',
                      position: 'sticky',
                      top: 0,
                      zIndex: 1,
                    }}
                  >
                    <th
                      style={{
                        padding: '0.6rem 0.75rem',
                        borderBottom: '1px solid #1f2937',
                        textAlign: 'left',
                        fontSize: 14,
                      }}
                    >
                      Route
                    </th>
                    <th
                      style={{
                        padding: '0.6rem 0.75rem',
                        borderBottom: '1px solid #1f2937',
                        textAlign: 'left',
                        fontSize: 14,
                      }}
                    >
                      Driver
                    </th>
                    <th
                      style={{
                        padding: '0.6rem 0.75rem',
                        borderBottom: '1px solid #1f2937',
                        textAlign: 'left',
                        fontSize: 14,
                      }}
                    >
                      Helper
                    </th>
                    <th
                      style={{
                        padding: '0.6rem 0.75rem',
                        borderBottom: '1px solid #1f2937',
                        textAlign: 'left',
                        fontSize: 14,
                      }}
                    >
                      Vehicle
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => (
                    <tr
                      key={row.id}
                      style={{
                        background: idx % 2 === 0 ? '#020617' : '#020617',
                      }}
                    >
                      <td
                        style={{
                          padding: '0.55rem 0.75rem',
                          borderBottom: '1px solid #0f172a',
                          fontSize: 18,
                          fontWeight: 600,
                        }}
                      >
                        {getRouteLabel(row.route_id)}
                      </td>
                      <td
                        style={{
                          padding: '0.55rem 0.75rem',
                          borderBottom: '1px solid #0f172a',
                          fontSize: 18,
                        }}
                      >
                        {getUserName(row.driver_id)}
                      </td>
                      <td
                        style={{
                          padding: '0.55rem 0.75rem',
                          borderBottom: '1px solid #0f172a',
                          fontSize: 18,
                        }}
                      >
                        {getUserName(row.helper_id)}
                      </td>
                      <td
                        style={{
                          padding: '0.55rem 0.75rem',
                          borderBottom: '1px solid #0f172a',
                          fontSize: 18,
                        }}
                      >
                        {getVehicleLabel(row.vehicle_id)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PublicKioskPage;
