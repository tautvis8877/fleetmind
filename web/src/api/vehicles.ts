const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

export interface Vehicle {
  vehicle_id: string;
  org_id: string;
  primary_department_id: string | null;
  internal_code: string;
  plate_number: string;
  vin: string | null;
  vehicle_type: string;
  brand: string | null;
  model: string | null;
  year: number | null;
  fuel_type: string | null;
  odometer_km: number | null;
  max_load_kg: number | null;
  status: string;
  is_available_for_planning: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface VehiclePayload {
  org_id: string;
  primary_department_id: string | null;
  internal_code: string;
  plate_number: string;
  vin?: string | null;
  vehicle_type: string;
  brand?: string | null;
  model?: string | null;
  year?: number | null;
  fuel_type?: string | null;
  odometer_km?: number | null;
  max_load_kg?: number | null;
  status?: string;
  is_available_for_planning?: boolean;
}

function authHeaders() {
  const token = localStorage.getItem('accessToken') || '';
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function getVehicles(
  orgId: string,
  departmentId?: string | null
): Promise<Vehicle[]> {
  const params = new URLSearchParams();
  params.set('org_id', orgId);
  if (departmentId) params.set('department_id', departmentId);

  const res = await fetch(`${API_BASE_URL}/vehicles?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}`,
    },
  });

  if (!res.ok) {
    throw new Error('Failed to fetch vehicles');
  }

  return res.json();
}

export async function createVehicle(payload: VehiclePayload): Promise<Vehicle> {
  const res = await fetch(`${API_BASE_URL}/vehicles`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to create vehicle');
  }

  return res.json();
}

export async function updateVehicle(
  vehicleId: string,
  payload: Omit<VehiclePayload, 'org_id'>
): Promise<Vehicle> {
  const res = await fetch(`${API_BASE_URL}/vehicles/${vehicleId}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to update vehicle');
  }

  return res.json();
}

export async function deleteVehicle(vehicleId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/vehicles/${vehicleId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}`,
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to delete vehicle');
  }
}
