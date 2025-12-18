import React, { useEffect, useState } from 'react';
import { naturalCompare } from '../utils/sort';
import { getDepartmentsForUser } from '../api/departments';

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
  plate_number?: string | null;
  internal_code?: string | null;
  primary_department_id?: string | null;
}

interface AssignmentRow {
  id: string;
  route_id: string | null;
  driver_id: string | null;
  helper_id: string | null;
  vehicle_id: string | null;
}

function getPreviousDate(dateStr: string): string {
  const dt = new Date(dateStr);
  dt.setDate(dt.getDate() - 1);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const DailyAssignmentsPage: React.FC = () => {
  const currentUserRaw =
    typeof window !== 'undefined'
      ? localStorage.getItem('currentUser')
      : null;
  const currentUser = currentUserRaw ? JSON.parse(currentUserRaw) : null;

  const orgId: string | null = currentUser?.org_id || null;
  const userId: string | null = currentUser?.user_id || null;

  const departmentFromUser: string | null =
    currentUser?.department_id ||
    currentUser?.department?.id ||
    currentUser?.departmentId ||
    null;

  const [resolvedDepartmentId, setResolvedDepartmentId] = useState<string | null>(
    departmentFromUser
  );

  const [workDate, setWorkDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  const [routes, setRoutes] = useState<RouteDef[]>([]);
  const [users, setUsers] = useState<SimpleUser[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [rows, setRows] = useState<AssignmentRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);

  // Resolve department
  useEffect(() => {
    const resolveDept = async () => {
      if (departmentFromUser) {
        return;
      }

      if (!userId) return;

      try {
        const deps = await getDepartmentsForUser(userId);
        if (deps?.length > 0) {
          setResolvedDepartmentId(deps[0].department_id);
        }
      } catch (err) {
        console.error('Failed to resolve department:', err);
      }
    };

    resolveDept();
  }, [departmentFromUser, userId]);

  // Load routes + users + vehicles + assignments
  useEffect(() => {
    const loadData = async () => {
      if (!orgId || !resolvedDepartmentId) {
        setLoadError('Cannot detect organization or department for this user.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setLoadError(null);

        // USERS
        const usersRes = await fetch(
          `${API_BASE_URL}/users?org_id=${orgId}`,
          { headers: authHeaders() },
        );
        if (!usersRes.ok) {
          throw new Error('Failed to load users');
        }
        const usersData: SimpleUser[] = await usersRes.json();
        const deptUsers = usersData.filter(
          (u) =>
            !u.department_id ||
            u.department_id === resolvedDepartmentId,
        );
        setUsers(deptUsers);

        // VEHICLES
        const vRes = await fetch(
          `${API_BASE_URL}/vehicles?org_id=${orgId}`,
          { headers: authHeaders() },
        );
        if (!vRes.ok) {
          throw new Error('Failed to load vehicles');
        }
        const vData: Vehicle[] = await vRes.json();
        const deptVehicles = vData.filter(
          (v) =>
            !v.primary_department_id ||
            v.primary_department_id === resolvedDepartmentId,
        );
        setVehicles(deptVehicles);

        // ROUTES
        const rRes = await fetch(
          `${API_BASE_URL}/routes?org_id=${orgId}`,
          { headers: authHeaders() },
        );
        if (!rRes.ok) {
          throw new Error('Failed to load routes');
        }
        const rData: any[] = await rRes.json();

        const mappedRoutes: RouteDef[] = rData.map((r) => {
          const num =
            r.route_number !== undefined && r.route_number !== null
              ? Number(r.route_number)
              : null;

          return {
            route_id: r.route_id || r.id,
            route_number: Number.isFinite(num) ? num : null,
            label:
              Number.isFinite(num) && num !== null
                ? `Rute ${num}`
                : r.label || r.route_name || r.route_code || 'Route',
          };
        });

        mappedRoutes.sort((a, b) =>
          naturalCompare(
            a.route_number !== null ? a.route_number : a.label,
            b.route_number !== null ? b.route_number : b.label,
          ),
        );
        setRoutes(mappedRoutes);

        // ASSIGNMENTS – mapuojam per route_id
        const aRes = await fetch(
          `${API_BASE_URL}/daily-assignments?org_id=${orgId}&department_id=${resolvedDepartmentId}&work_date=${workDate}`,
          { headers: authHeaders() },
        );

        const assignmentByRoute = new Map<
          string,
          { driver_id: string | null; helper_id: string | null; vehicle_id: string | null }
        >();

        if (aRes.ok) {
          const aData: any[] = await aRes.json();
          for (const a of aData) {
            const rid: string | null = a.route_id || null;
            if (!rid) continue;

            assignmentByRoute.set(rid, {
              driver_id: a.driver_id ?? null,
              helper_id: a.helper_id ?? null,
              vehicle_id: a.vehicle_id ?? null,
            });
          }
        } else if (aRes.status !== 404) {
          // 404 = nėra duomenų šiai dienai – čia normalu
          throw new Error('Failed to load assignments');
        }

        // UI ROWS: vienas row per route
        const uiRows: AssignmentRow[] = mappedRoutes.map((r, idx) => {
          const assigned = assignmentByRoute.get(r.route_id);

          return {
            id: `row-${idx + 1}`,
            route_id: r.route_id,
            driver_id: assigned?.driver_id ?? null,
            helper_id: assigned?.helper_id ?? null,
            vehicle_id: assigned?.vehicle_id ?? null,
          };
        });

        setRows(uiRows);
      } catch (err: any) {
        console.error(err);
        setLoadError(err.message || 'Failed to load daily assignments');
        setRows([]);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [orgId, resolvedDepartmentId, workDate]);

  const handleSaveDay = async () => {
    if (!orgId || !resolvedDepartmentId) {
      alert('Missing organization or department.');
      return;
    }

    try {
      setSaving(true);

      const payload = rows.map((r) => ({
        route_id: r.route_id,
        driver_id: r.driver_id,
        helper_id: r.helper_id,
        vehicle_id: r.vehicle_id,
      }));

      const res = await fetch(`${API_BASE_URL}/daily-assignments`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          org_id: orgId,
          department_id: resolvedDepartmentId,
          work_date: workDate,
          rows: payload,
        }),
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || 'Failed to save assignments');
      }

      alert('Assignments saved.');
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to save assignments');
    } finally {
      setSaving(false);
    }
  };

  const handleChangeDriver = (rowId: string, value: string | null) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, driver_id: value } : r,
      ),
    );
  };

  const handleChangeHelper = (rowId: string, value: string | null) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, helper_id: value } : r,
      ),
    );
  };

  const handleChangeVehicle = (rowId: string, value: string | null) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, vehicle_id: value } : r,
      ),
    );
  };

  const handleCopyFromPreviousDay = async () => {
    if (!orgId || !resolvedDepartmentId) return;

    const prevDate = getPreviousDate(workDate);

    try {
      setCopying(true);

      const res = await fetch(
        `${API_BASE_URL}/daily-assignments?org_id=${orgId}&department_id=${resolvedDepartmentId}&work_date=${prevDate}`,
        { headers: authHeaders() },
      );

      if (!res.ok) {
        alert('No data for previous day.');
        return;
      }

      const prevAssignments: any[] = await res.json();

      const map = new Map<
        string,
        { driver_id: string | null; helper_id: string | null; vehicle_id: string | null }
      >();

      for (const a of prevAssignments) {
        const rid: string | null = a.route_id || null;
        if (!rid) continue;

        map.set(rid, {
          driver_id: a.driver_id ?? null,
          helper_id: a.helper_id ?? null,
          vehicle_id: a.vehicle_id ?? null,
        });
      }

      const newRows = rows.map((r) => {
        if (!r.route_id) return r;
        const m = map.get(r.route_id);
        if (!m) return r;
        return {
          ...r,
          driver_id: m.driver_id,
          helper_id: m.helper_id,
          vehicle_id: m.vehicle_id,
        };
      });

      setRows(newRows);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to copy from previous day');
    } finally {
      setCopying(false);
    }
  };

  const getRouteLabel = (routeId: string | null): string => {
    if (!routeId) return '-';
    const r = routes.find((x) => x.route_id === routeId);
    if (!r) return '-';
    if (r.route_number !== null && r.route_number !== undefined) {
      return `Rute ${r.route_number}`;
    }
    return r.label;
  };

  const driverOptions = users.filter(
    (u) => u.role === 'driver' || u.role === 'leader',
  );

  const helperOptions = users.filter(
    (u) => u.role === 'assistant' || u.role === 'driver',
  );

  const getVehicleLabel = (vehicleId: string | null): string => {
    if (!vehicleId) return '–';
    const v = vehicles.find((x) => x.vehicle_id === vehicleId);
    if (!v) return '–';
    if (v.plate_number && v.internal_code) {
      return `${v.plate_number} – ${v.internal_code}`;
    }
    return v.plate_number || v.internal_code || 'Vehicle';
  };

  if (loading) {
    return (
      <div style={{ padding: '2rem', color: '#e5e7eb' }}>
        Loading assignments...
      </div>
    );
  }

  const canEdit = !!orgId && !!resolvedDepartmentId;

  return (
    <div
      style={{
        padding: '2rem',
        color: '#e5e7eb',
        background: '#020617',
        minHeight: '100vh',
      }}
    >
      <h1 style={{ marginBottom: '1rem' }}>Daily assignments</h1>

      {loadError && (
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
          {loadError}
        </div>
      )}

      {/* Date + actions */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label
            htmlFor="work-date"
            style={{ fontSize: 13, color: '#9ca3af' }}
          >
            Work date
          </label>
          <input
            id="work-date"
            type="date"
            value={workDate}
            onChange={(e) => setWorkDate(e.target.value)}
            style={{
              background: '#020617',
              color: '#e5e7eb',
              border: '1px solid #4b5563',
              borderRadius: 6,
              padding: '0.35rem 0.6rem',
              fontSize: 14,
            }}
          />
        </div>

        <button
          onClick={handleSaveDay}
          disabled={!canEdit || saving}
          style={{
            background: !canEdit || saving ? '#4b5563' : '#10b981',
            padding: '0.45rem 0.9rem',
            borderRadius: 6,
            border: 'none',
            color: 'white',
            cursor: !canEdit || saving ? 'not-allowed' : 'pointer',
          }}
        >
          {saving ? 'Saving…' : 'Save day'}
        </button>

        <button
          onClick={handleCopyFromPreviousDay}
          disabled={!canEdit || copying}
          style={{
            background: !canEdit || copying ? '#4b5563' : '#0ea5e9',
            padding: '0.45rem 0.9rem',
            borderRadius: 6,
            border: 'none',
            color: 'white',
            cursor: !canEdit || copying ? 'not-allowed' : 'pointer',
          }}
        >
          {copying ? 'Copying…' : 'Copy from previous day'}
        </button>
      </div>

      {/* Table */}
      <div
        style={{
          borderRadius: 12,
          border: '1px solid #111827',
          overflow: 'hidden',
        }}
      >
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              minWidth: 800,
            }}
          >
            <thead>
              <tr style={{ background: '#111827' }}>
                <th style={{ padding: 8, textAlign: 'left' }}>Route</th>
                <th style={{ padding: 8, textAlign: 'left' }}>Driver</th>
                <th style={{ padding: 8, textAlign: 'left' }}>Helper</th>
                <th style={{ padding: 8, textAlign: 'left' }}>Vehicle</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} style={{ background: '#020617' }}>
                  <td
                    style={{
                      padding: 8,
                      borderBottom: '1px solid #0f172a',
                      fontWeight: 600,
                    }}
                  >
                    {getRouteLabel(r.route_id)}
                  </td>
                  <td
                    style={{
                      padding: 8,
                      borderBottom: '1px solid #0f172a',
                    }}
                  >
                    <select
                      disabled={!canEdit}
                      value={r.driver_id || ''}
                      onChange={(e) =>
                        handleChangeDriver(r.id, e.target.value || null)
                      }
                      style={{
                        background: '#020617',
                        color: '#e5e7eb',
                        border: '1px solid #4b5563',
                        borderRadius: 6,
                        padding: '0.25rem 0.4rem',
                        fontSize: 14,
                        minWidth: 180,
                      }}
                    >
                      <option value="">–</option>
                      {driverOptions.map((u) => (
                        <option key={u.user_id} value={u.user_id}>
                          {u.first_name} {u.last_name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td
                    style={{
                      padding: 8,
                      borderBottom: '1px solid #0f172a',
                    }}
                  >
                    <select
                      disabled={!canEdit}
                      value={r.helper_id || ''}
                      onChange={(e) =>
                        handleChangeHelper(r.id, e.target.value || null)
                      }
                      style={{
                        background: '#020617',
                        color: '#e5e7eb',
                        border: '1px solid #4b5563',
                        borderRadius: 6,
                        padding: '0.25rem 0.4rem',
                        fontSize: 14,
                        minWidth: 180,
                      }}
                    >
                      <option value="">–</option>
                      {helperOptions.map((u) => (
                        <option key={u.user_id} value={u.user_id}>
                          {u.first_name} {u.last_name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td
                    style={{
                      padding: 8,
                      borderBottom: '1px solid #0f172a',
                    }}
                  >
                    <select
                      disabled={!canEdit}
                      value={r.vehicle_id || ''}
                      onChange={(e) =>
                        handleChangeVehicle(r.id, e.target.value || null)
                      }
                      style={{
                        background: '#020617',
                        color: '#e5e7eb',
                        border: '1px solid #4b5563',
                        borderRadius: 6,
                        padding: '0.25rem 0.4rem',
                        fontSize: 14,
                        minWidth: 180,
                      }}
                    >
                      <option value="">–</option>
                      {vehicles.map((v) => (
                        <option key={v.vehicle_id} value={v.vehicle_id}>
                          {getVehicleLabel(v.vehicle_id)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div
          style={{
            padding: '0.35rem 0.75rem',
            fontSize: 12,
            color: '#9ca3af',
            background: '#020617',
            borderTop: '1px solid #111827',
          }}
        >
          Rows reflect all company routes. Changes are saved only when you press
          &quot;Save day&quot;.
        </div>
      </div>
    </div>
  );
};

export default DailyAssignmentsPage;
