import { type RoutePoint } from '../components/RoutePointModal';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

function authHeaders() {
  const token = localStorage.getItem('accessToken') || '';
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

// GET route points for given org + route_code
export async function fetchRoutePoints(
  orgId: string,
  routeCode: string
): Promise<RoutePoint[]> {
  const params = new URLSearchParams();
  params.set('org_id', orgId);
  params.set('route_code', routeCode);

  const res = await fetch(
    `${API_BASE_URL}/route-points?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}`,
      },
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to fetch route points');
  }

  const data = await res.json();

  const points: RoutePoint[] = (data || []).map((row: any) => ({
    id: row.id || row.route_point_id,
    address: row.address || '',
    latitude:
      row.latitude === null || row.latitude === undefined
        ? null
        : Number(row.latitude),
    longitude:
      row.longitude === null || row.longitude === undefined
        ? null
        : Number(row.longitude),
    matavfall: !!row.matavfall,
    restavfall: !!row.restavfall,
    papir: !!row.papir,
    glass: !!row.glass,
    hageavfall: !!row.hageavfall,
  }));

  return points;
}

// CREATE / UPDATE single route point
export async function saveRoutePoint(
  orgId: string,
  routeCode: string,
  departmentId: string | null,
  point: RoutePoint
): Promise<RoutePoint> {
  const body: any = {
    org_id: orgId,
    route_code: routeCode,
    department_id: departmentId,
    address: point.address || null,
    latitude: point.latitude,
    longitude: point.longitude,
    matavfall: !!point.matavfall,
    restavfall: !!point.restavfall,
    papir: !!point.papir,
    glass: !!point.glass,
    hageavfall: !!point.hageavfall,
  };

  if (point.id && !point.id.startsWith('new-')) {
    body.route_point_id = point.id;
  }

  const res = await fetch(`${API_BASE_URL}/route-points`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to save route point');
  }

  const row = await res.json();

  const saved: RoutePoint = {
    id: row.id || row.route_point_id,
    address: row.address || '',
    latitude:
      row.latitude === null || row.latitude === undefined
        ? null
        : Number(row.latitude),
    longitude:
      row.longitude === null || row.longitude === undefined
        ? null
        : Number(row.longitude),
    matavfall: !!row.matavfall,
    restavfall: !!row.restavfall,
    papir: !!row.papir,
    glass: !!row.glass,
    hageavfall: !!row.hageavfall,
  };

  return saved;
}

export async function deleteRoutePoint(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/route-points/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}`,
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to delete route point');
  }
}
