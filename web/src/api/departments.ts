const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

export async function getDepartments(org_id: string) {
  const token = localStorage.getItem('accessToken');

  const res = await fetch(`${API_BASE_URL}/departments?org_id=${org_id}`, {
    headers: {
      Authorization: `Bearer ${token ?? ''}`,
    },
  });

  if (!res.ok) {
    throw new Error('Failed to load departments');
  }

  return res.json();
}

export async function createDepartment(org_id: string, data: { name: string; code?: string }) {
  const token = localStorage.getItem('accessToken');

  const res = await fetch(`${API_BASE_URL}/departments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token ?? ''}`,
    },
    body: JSON.stringify({
      org_id,
      ...data,
    }),
  });

  if (!res.ok) {
    throw new Error('Failed to create department');
  }

  return res.json();
}

export async function updateDepartment(department_id: string, data: any) {
  const token = localStorage.getItem('accessToken');

  const res = await fetch(`${API_BASE_URL}/departments/${department_id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token ?? ''}`,
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    throw new Error('Failed to update department');
  }

  return res.json();
}

export async function deleteDepartment(department_id: string) {
  const token = localStorage.getItem('accessToken');

  const res = await fetch(`${API_BASE_URL}/departments/${department_id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token ?? ''}`,
    },
  });

  if (!res.ok) {
    throw new Error('Failed to delete department');
  }

  return res.json();
}

export async function getDepartmentLeaders(department_id: string) {
  const token = localStorage.getItem('accessToken');

  const res = await fetch(`${API_BASE_URL}/departments/${department_id}/leaders`, {
    headers: {
      Authorization: `Bearer ${token ?? ''}`,
    },
  });

  if (!res.ok) {
    throw new Error('Failed to load department leaders');
  }

  return res.json();
}

export async function createDepartmentLeader(
  department_id: string,
  data: { first_name: string; last_name: string; email: string }
) {
  const token = localStorage.getItem('accessToken');

  const res = await fetch(`${API_BASE_URL}/departments/${department_id}/leaders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token ?? ''}`,
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    throw new Error('Failed to create department leader');
  }

  return res.json();
}
export interface UserDepartment {
  department_id: string;
  name: string;
  org_id: string;
}

export async function getDepartmentsForUser(
  userId: string
): Promise<UserDepartment[]> {
  const token = localStorage.getItem('accessToken') || '';

  const res = await fetch(
    `${API_BASE_URL}/departments/for-user/${userId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!res.ok) {
    throw new Error('Failed to fetch departments for user');
  }

  return res.json();
}
