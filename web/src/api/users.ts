const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

export type UserRole = 'driver' | 'assistant' | 'leader' | 'admin';

export interface OrgUser {
  user_id: string;
  org_id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: UserRole | null;
  is_active: boolean;
  created_at?: string;
}

function getAuthHeaders() {
  const token = localStorage.getItem('accessToken');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token ?? ''}`,
  };
}

export async function getUsers(org_id: string): Promise<OrgUser[]> {
  const res = await fetch(`${API_BASE_URL}/users?org_id=${org_id}`, {
    headers: {
      Authorization: getAuthHeaders().Authorization,
    },
  });

  const text = await res.text();

  if (!res.ok) {
    console.error('Failed to load users:', text);
    throw new Error('Failed to load users');
  }

  return JSON.parse(text);
}

export async function getUser(user_id: string): Promise<OrgUser> {
  const res = await fetch(`${API_BASE_URL}/users/${user_id}`, {
    headers: {
      Authorization: getAuthHeaders().Authorization,
    },
  });

  const text = await res.text();

  if (!res.ok) {
    console.error('Failed to load user:', text);
    throw new Error('Failed to load user');
  }

  return JSON.parse(text);
}

export async function createUser(data: {
  org_id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: UserRole;
  is_active?: boolean;
}): Promise<{ user: OrgUser; password?: string }> {
  const res = await fetch(`${API_BASE_URL}/users`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });

  const text = await res.text();

  if (!res.ok) {
    console.error('Failed to create user:', text);
    try {
      const parsed = JSON.parse(text);
      if (parsed.message) throw new Error(parsed.message);
    } catch {
      throw new Error('Failed to create user');
    }
  }

  return JSON.parse(text);
}

export async function updateUser(
  user_id: string,
  data: {
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: UserRole | null;
    is_active?: boolean;
  }
): Promise<OrgUser> {
  const res = await fetch(`${API_BASE_URL}/users/${user_id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });

  const text = await res.text();

  if (!res.ok) {
    console.error('Failed to update user:', text);
    try {
      const parsed = JSON.parse(text);
      if (parsed.message) throw new Error(parsed.message);
    } catch {
      throw new Error('Failed to update user');
    }
  }

  return JSON.parse(text);
}

export async function generateUserPassword(
  user_id: string
): Promise<{ password: string }> {
  const res = await fetch(`${API_BASE_URL}/users/${user_id}/generate-password`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });

  const text = await res.text();

  if (!res.ok) {
    console.error('Failed to generate user password:', text);
    try {
      const parsed = JSON.parse(text);
      if (parsed.message) throw new Error(parsed.message);
    } catch {
      throw new Error('Failed to generate user password');
    }
  }

  return JSON.parse(text);
}
