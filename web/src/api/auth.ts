const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.fleet-mind.com';

export interface LoginResponse {
  accessToken: string;
  user: {
    user_id: string;
    org_id: string | null;
    first_name: string;
    last_name: string;
    email: string;
    is_super_admin: boolean;
    must_change_password?: boolean;
  };
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  const text = await res.text();

  if (!res.ok) {
    try {
      const data = JSON.parse(text);
      if (data.message) {
        throw new Error(data.message);
      }
    } catch {
      throw new Error('Login failed');
    }
  }

  return JSON.parse(text);
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const token = localStorage.getItem('accessToken');
  if (!token) {
    throw new Error('Not authenticated');
  }

  const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });

  const text = await res.text();

  if (!res.ok) {
    try {
      const data = JSON.parse(text);
      if (data.message) {
        throw new Error(data.message);
      }
    } catch {
      throw new Error('Failed to change password');
    }
  }
}

export async function changeEmail(
  currentPassword: string,
  newEmail: string
): Promise<{ email: string }> {
  const token = localStorage.getItem('accessToken');
  if (!token) {
    throw new Error('Not authenticated');
  }

  const res = await fetch(`${API_BASE_URL}/auth/change-email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      current_password: currentPassword,
      new_email: newEmail,
    }),
  });

  const text = await res.text();

  if (!res.ok) {
    try {
      const data = JSON.parse(text);
      if (data.message) {
        throw new Error(data.message);
      }
    } catch {
      throw new Error('Failed to change email');
    }
  }

  return JSON.parse(text);
}
