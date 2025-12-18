import React, { useEffect, useState } from 'react';
import { getDepartmentsForUser } from '../api/departments';

interface SimpleUser {
  user_id: string;
  first_name: string;
  last_name: string;
  role: string;
  department_id?: string | null;
}

interface Vehicle {
  vehicle_id: string;
  org_id?: string;
  primary_department_id?: string | null;
  internal_code?: string | null;
  plate_number?: string | null;
}

interface RouteDef {
  route_id: string;
  route_number: number;
}

interface AssignmentRow {
  id: string;
  route_id: string | null;
  vehicle_id: string | null;
  driver_id: string | null;
  helper_id: string | null;
}

const API_BASE_URL =
  (import.meta as any).env?.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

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

const KioskPage: React.FC = () => {
  const currentUserRaw =
    typeof window !== 'undefined'
      ? localStorage.getItem('currentUser')
      : null;
  const currentUser = currentUserRaw ? JSON.parse(currentUserRaw) : null;

  const orgId: string | null = currentUser?.org_id || null;
  const userId: string | null =
    currentUser?.user_id || currentUser?.userId || null;

  const departmentFromUser: string | null =
    currentUser?.department_id ||
    currentUser?.departmentId ||
    currentUser?.department?.department_id ||
    currentUser?.department?.id ||
    null;

  const [resolvedDepartmentId, setResolvedDepartmentId] =
    useState<string | null>(departmentFromUser);

  const [workDate] = useState<string>(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });

  const [users, setUsers] = useState<SimpleUser[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [routes, setRoutes] = useState<RouteDef[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // departamentas
  useEffect(() => {
    const resolveDepartment = async () => {
      if (departmentFromUser) {
        setResolvedDepartmentId(departmentFromUser);
        return;
      }

      if (!userId) {
        setResolvedDepartmentId(null);
        return;
      }

      try {
        const deps = await getDepartmentsForUser(userId);
        if (deps && deps.length > 0) {
          setResolvedDepartmentId(deps[0].department_id);
        } else {
          setResolvedDepartmentId(null);
        }
      } catch (err) {
        console.error('Failed to resolve department for user', err);
        setResolvedDepartmentId(null);
      }
    };

    resolveDepartment();
  }, [departmentFromUser, userId]);

  // helperiai labelams
  const getVehicleLabel = (vehicleId: string | null) => {
    if (!vehicleId) return '';
    const v = vehicles.find((x) => x.vehicle_id === vehicleId);
    if (!v) return '';
    if (v.plate_number && v.internal_code) {
      return `${v.plate_number} – ${v.internal_code}`;
    }
    return v.plate_number || v.internal_code || '';
  };

  const getRouteLabel = (routeId: string | null) => {
    if (!routeId) return '';
    const r = routes.find((x) => x.route_id === routeId);
    if (!r) return '';
    return `Rute ${r.route_number}`;
  };

  const getUserName = (userId: string | null) => {
    if (!userId) return '';
    const u = users.find((x) => x.user_id === userId);
    if (!u) return '';
    return `${u.first_name} ${u.last_name}`;
  };

  // load viską kioskui
  useEffect(() => {
    const loadAll = async () => {
      if (!orgId || !resolvedDepartmentId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // users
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
            !u.department_id || u.department_id === resolvedDepartmentId,
        );
        setUsers(deptUsers);

        // vehicles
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
            v.primary_department_id === resolvedDepartmentId,
        );
        setVehicles(deptVehicles);

        // routes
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
        const mappedRoutes: RouteDef[] = routesData
          .filter((r) => r.route_number != null)
          .map((r) => ({
            route_id: r.route_id || r.id,
            route_number: Number(r.route_number),
          }))
          .sort((a, b) => a.route_number - b.route_number);
        setRoutes(mappedRoutes);

        // assignments (šiandienai)
        const assUrl = `${API_BASE_URL}/daily-assignments?org_id=${encodeURIComponent(
          orgId,
        )}&department_id=${encodeURIComponent(
          resolvedDepartmentId,
        )}&work_date=${workDate}`;

        const assRes = await fetch(assUrl, { headers: authHeaders() });
        if (!assRes.ok) {
          if (assRes.status === 404) {
            setAssignments([]);
          } else {
            const text = await assRes.text().catch(() => '');
            throw new Error(
              `Failed to load assignments: ${assRes.status} ${assRes.statusText} ${text}`,
            );
          }
        } else {
          const data: any[] = await assRes.json();
          const mappedAssignments: AssignmentRow[] = data.map((d) => ({
            id: d.id,
            route_id: d.route_id || null,
            vehicle_id: d.vehicle_id || null,
            driver_id: d.driver_id || null,
            helper_id: d.helper_id || null,
          }));
          setAssignments(mappedAssignments);
        }
      } catch (err: any) {
        console.error(err);
        setError(err.message || 'Failed to load kiosk data');
        setAssignments([]);
      } finally {
        setLoading(false);
      }
    };

    loadAll();
  }, [orgId, resolvedDepartmentId, workDate]);

  // praturtintas sąrašas rodymui
  const displayRows = assignments
    .map((a) => {
      const routeLabel = getRouteLabel(a.route_id);
      const driverName = getUserName(a.driver_id);
      const helperName = getUserName(a.helper_id);
      const vehicleLabel = getVehicleLabel(a.vehicle_id);

      // maršruto numeris sortui
      let routeNumber: number | null = null;
      if (a.route_id) {
        const r = routes.find((x) => x.route_id === a.route_id);
        if (r) routeNumber = r.route_number;
      }

      return {
        ...a,
        routeLabel,
        driverName,
        helperName,
        vehicleLabel,
        routeNumber,
      };
    })
    .sort((a, b) => {
      const ra = a.routeNumber ?? 9999;
      const rb = b.routeNumber ?? 9999;
      if (ra !== rb) return ra - rb;
      return (a.vehicleLabel || '').localeCompare(b.vehicleLabel || '');
    });
// AUTO REFRESH kas 15 sekundžių
useEffect(() => {
  const interval = setInterval(() => {
    window.location.reload();
  }, 15000); // 15 sec

  return () => clearInterval(interval);
}, []);
  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#020617',
        color: 'white',
        padding: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          marginBottom: '1rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.8rem' }}>Kiosk</h1>
          <p
            style={{
              margin: 0,
              marginTop: 4,
              fontSize: 14,
              color: '#9ca3af',
            }}
          >
            Šiandienos maršrutai ir komandos
          </p>
        </div>
        <div style={{ textAlign: 'right', fontSize: 14, color: '#9ca3af' }}>
          <div>Data: {workDate}</div>
          {resolvedDepartmentId && (
            <div>Dept ID: {resolvedDepartmentId}</div>
          )}
        </div>
      </div>

      {(!orgId || !resolvedDepartmentId) && (
        <div
          style={{
            background: '#7f1d1d',
            padding: '0.5rem 0.75rem',
            borderRadius: 8,
            marginBottom: '0.75rem',
            fontSize: 14,
          }}
        >
          Trūksta organizacijos ar departamento – patikrink paskyrą.
        </div>
      )}

      {error && (
        <div
          style={{
            background: '#7f1d1d',
            padding: '0.5rem 0.75rem',
            borderRadius: 8,
            marginBottom: '0.75rem',
            fontSize: 14,
          }}
        >
          {error}
        </div>
      )}

      {loading && <p>Loading...</p>}

      {/* Pagrindinė lentelė – tik scroll, jokio edit */}
      <div
        style={{
          flex: 1,
          marginTop: '0.5rem',
          borderRadius: 8,
          border: '1px solid #1f2937',
          overflowY: 'auto',
        }}
      >
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '1.1rem',
          }}
        >
          <thead style={{ position: 'sticky', top: 0, background: '#0f172a' }}>
            <tr>
              <th
                style={{
                  padding: '0.75rem',
                  borderBottom: '1px solid #1f2937',
                  textAlign: 'left',
                }}
              >
                Route
              </th>
              <th
                style={{
                  padding: '0.75rem',
                  borderBottom: '1px solid #1f2937',
                  textAlign: 'left',
                }}
              >
                Driver
              </th>
              <th
                style={{
                  padding: '0.75rem',
                  borderBottom: '1px solid #1f2937',
                  textAlign: 'left',
                }}
              >
                Helper
              </th>
              <th
                style={{
                  padding: '0.75rem',
                  borderBottom: '1px solid #1f2937',
                  textAlign: 'left',
                }}
              >
                Vehicle
              </th>
            </tr>
          </thead>
          <tbody>
            {displayRows.length === 0 && !loading && (
              <tr>
                <td
                  colSpan={4}
                  style={{
                    padding: '1.5rem',
                    textAlign: 'center',
                    color: '#9ca3af',
                  }}
                >
                  Šiai dienai priskyrimų nėra.
                </td>
              </tr>
            )}

            {displayRows.map((row) => (
              <tr key={row.id} style={{ background: '#020617' }}>
                <td
                  style={{
                    padding: '0.75rem',
                    borderBottom: '1px solid #1f2937',
                    fontWeight: 600,
                  }}
                >
                  {row.routeLabel || '–'}
                </td>
                <td
                  style={{
                    padding: '0.75rem',
                    borderBottom: '1px solid #1f2937',
                  }}
                >
                  {row.driverName || '–'}
                </td>
                <td
                  style={{
                    padding: '0.75rem',
                    borderBottom: '1px solid #1f2937',
                  }}
                >
                  {row.helperName || '–'}
                </td>
                <td
                  style={{
                    padding: '0.75rem',
                    borderBottom: '1px solid #1f2937',
                  }}
                >
                  {row.vehicleLabel || '–'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default KioskPage;
