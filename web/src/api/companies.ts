const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

export async function getCompanies() {
  const token = localStorage.getItem('accessToken');

  const res = await fetch(`${API_BASE_URL}/companies`, {
    headers: {
      Authorization: `Bearer ${token ?? ''}`,
    },
  });

  if (!res.ok) {
    throw new Error('Failed to load companies');
  }

  return res.json();
}

export async function createCompany(data: any) {
  const token = localStorage.getItem('accessToken');

  const res = await fetch(`${API_BASE_URL}/companies`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token ?? ''}`,
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    throw new Error('Failed to create company');
  }

  return res.json();
}
