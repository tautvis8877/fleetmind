const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

export interface DriverProfileData {
  driver_profile_id: string | null;
  user_id: string;
  license_number: string;
  license_expires_at: string | null;
  code95_number: string | null;
  code95_expires_at: string | null;
  has_crane_permit: boolean;
  has_mechanic_permit: boolean;
  other_permissions: any | null;
  medical_check_expires_at: string | null;
  notes: string | null;
}

export async function getDriverProfile(userId: string): Promise<DriverProfileData> {
  const token = localStorage.getItem('accessToken') || '';

  const res = await fetch(`${API_BASE_URL}/driver-profiles/${userId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) throw new Error('Failed to fetch driver profile');
  return res.json();
}

export async function saveDriverProfile(
  userId: string,
  data: DriverProfileData
): Promise<DriverProfileData> {
  const token = localStorage.getItem('accessToken') || '';

  const res = await fetch(`${API_BASE_URL}/driver-profiles/${userId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to save driver profile');
  }

  return res.json();
}
