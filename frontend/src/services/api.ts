const RAW_API_ORIGIN = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE = RAW_API_ORIGIN ? `${RAW_API_ORIGIN}/api` : '/api';

class ApiClient {
  private getToken(): string | null {
    return localStorage.getItem('sla_token');
  }

  private getHeaders(isFormData = false): HeadersInit {
    const headers: Record<string, string> = {};
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }
    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  async request<T>(endpoint: string, options: RequestInit = {}, isFormData = false): Promise<T> {
    const url = `${API_BASE}${endpoint}`;
    const headers = this.getHeaders(isFormData);

    const response = await fetch(url, {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    });

    if (response.status === 401) {
      let authDetail = 'Session expired. Please log in again.';
      try {
        const errJson = await response.json();
        if (typeof errJson?.detail === 'string' && errJson.detail) {
          authDetail = errJson.detail;
        }
      } catch {
        // keep default
      }

      const isAuthPage =
        window.location.pathname.includes('/login') ||
        window.location.pathname.includes('/register');

      if (!isAuthPage) {
        localStorage.removeItem('sla_token');
        localStorage.removeItem('sla_user');
        window.location.href = '/login';
      }
      throw new Error(authDetail);
    }

    if (!response.ok) {
      let errorDetail = `Request failed (HTTP ${response.status}).`;
      try {
        const rawText = await response.text();
        if (rawText) {
          try {
            const errorJson = JSON.parse(rawText);
            if (typeof errorJson.detail === 'string' && errorJson.detail) {
              errorDetail = errorJson.detail;
            } else if (Array.isArray(errorJson.detail) && errorJson.detail.length > 0) {
              errorDetail = errorJson.detail
                .map((item: { msg?: string; loc?: string[] }) => item.msg || 'Invalid input')
                .join('; ');
            } else if (typeof errorJson.message === 'string' && errorJson.message) {
              errorDetail = errorJson.message;
            }
          } catch {
            // Non-JSON response (e.g. HTML or plain text error from proxy/host)
            const compact = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            if (compact) {
              errorDetail = `Server error (HTTP ${response.status}): ${compact.slice(0, 180)}`;
            }
          }
        }
      } catch {
        errorDetail = response.statusText || errorDetail;
      }
      throw new Error(errorDetail);
    }

    // Check if response is JSON or blob
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return response.json();
    }
    return response.text() as unknown as T;
  }

  get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  post<T>(endpoint: string, data?: unknown): Promise<T> {
    const isFormData = data instanceof FormData;
    return this.request<T>(endpoint, {
      method: 'POST',
      body: isFormData ? data : JSON.stringify(data),
    }, isFormData);
  }

  put<T>(endpoint: string, data?: unknown): Promise<T> {
    const isFormData = data instanceof FormData;
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: isFormData ? data : JSON.stringify(data),
    }, isFormData);
  }

  delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }

  async download(endpoint: string, defaultFilename: string): Promise<void> {
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${API_BASE}${endpoint}`, { headers });
    if (!response.ok) throw new Error('Download failed.');

    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    
    // Extract filename from header if present
    const disposition = response.headers.get('content-disposition');
    let filename = defaultFilename;
    if (disposition && disposition.indexOf('filename=') !== -1) {
      const match = disposition.match(/filename=(.+)/);
      if (match && match[1]) filename = match[1].replace(/['"]/g, '');
    }

    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(downloadUrl);
  }
}

export const api = new ApiClient();
