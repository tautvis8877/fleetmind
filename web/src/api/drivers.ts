const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

export interface DriverProfile {
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  is_active: boolean;
  role: string;
  department_id: string | null;
}

interface CreateDriverPayload {
  org_id: string;
  department_id: string;
  first_name: string;
  last_name: string;
  email: string;
}

export async function getDrivers(
  orgId: string,
  departmentId?: string | null
): Promise<DriverProfile[]> {
  const token = localStorage.getItem('accessToken') || '';

  const params = new URLSearchParams();
  params.set('org_id', orgId);
  if (departmentId) {
    params.set('department_id', departmentId);
  }

  const url = `${API_BASE_URL}/drivers?${params.toString()}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error('Failed to fetch drivers');
  }

  return res.json();
}

export async function createDriver(data: CreateDriverPayload) {
  const token = localStorage.getItem('accessToken') || '';

  const res = await fetch(`${API_BASE_URL}/drivers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(err);
  }

  return res.json();
}
