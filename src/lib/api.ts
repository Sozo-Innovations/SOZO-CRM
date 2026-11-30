// API Client for GlobXplore CRM
import { toast } from "sonner";
// The production SPA is hosted on Vercel while the Express API runs on Render.
// Keep VITE_API_URL as the deployment override, but never send production API
// requests to Vercel's static SPA rewrite.
const configuredApiUrl = String(import.meta.env.VITE_API_URL || '').trim();
const frontendOrigin = typeof window === 'undefined' ? '' : window.location.origin;
const configuredApiIsSameOrigin = Boolean(configuredApiUrl && frontendOrigin && new URL(configuredApiUrl, frontendOrigin).origin === frontendOrigin);
const productionApiUrl = 'https://globxplore-2.onrender.com/api';
const BASE_URL = (import.meta.env.PROD && (!configuredApiUrl || configuredApiIsSameOrigin)
  ? productionApiUrl
  : configuredApiUrl || '/api').replace(/\/$/, '');

/**
 * Basic helper to add auth token
 */
const getHeaders = (): HeadersInit => {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

/**
 * Helper to log and execute fetch requests
 */
// Utility: mask Authorization header when logging
function maskAuth(headers?: any) {
  if (!headers) return headers;
  try {
    const h = { ...headers } as Record<string, any>;
    if (h.Authorization) h.Authorization = 'Bearer ****';
    if (h.authorization) h.authorization = 'Bearer ****';
    return h;
  } catch (e) {
    return headers;
  }
}

function parseBodyForLog(body: any) {
  if (!body) return null;
  try {
    if (typeof body === 'string') {
      return JSON.parse(body);
    }
    if (body instanceof FormData) return '[FormData]';
    return body;
  } catch (e) {
    return body;
  }
}

function redactSensitive(value: any): any {
  if (Array.isArray(value)) return value.map(redactSensitive);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) =>
    /password|token|secret|api.?key|otp|authorization.?code|^code$/i.test(key) ? [key, '[REDACTED]'] : [key, redactSensitive(item)]
  ));
}

const apiFetch = async (url: string, options: RequestInit = {}): Promise<Response> => {
  const method = (options.method || 'GET').toUpperCase();
  const shortUrl = url.replace(BASE_URL, '');
  const startTime = performance.now();

  // Log request (group is open so it's immediately visible)
  const requestBody = redactSensitive(parseBodyForLog(options.body));
  const defaultHeaders = getHeaders();
  const requestHeaders = {
    ...(defaultHeaders as Record<string, string>),
    ...(options.headers ? (options.headers as Record<string, string>) : {})
  };
  console.group(`%c[API] ➤ ${method} ${shortUrl}`, 'color: #6c8ebf; font-weight: bold;');
  console.log('%c📤 Headers:', 'color: #f59e0b; font-weight: bold;', maskAuth(requestHeaders));
  if (requestBody !== null) {
    console.log('%c📤 Sending:', 'color: #a78bfa; font-weight: bold;', requestBody);
  } else {
    console.log('%c📤 Sending:', 'color: #a78bfa; font-weight: bold;', '(no body)');
  }
  console.groupEnd();

  try {
    const response = await fetch(url, options);
    const duration = Math.round(performance.now() - startTime);
    const isOk = response.ok;
    const style = isOk
      ? 'color: #4caf8a; font-weight: bold;'
      : 'color: #e05c5c; font-weight: bold;';

    // Clone response so we can read the body for logging without consuming it
    const cloned = response.clone();
    cloned.json().then((data) => {
      console.group(
        `%c[API] ${isOk ? '✔' : '✖'} ${method} ${shortUrl} → ${response.status} (${duration}ms)`,
        style
      );
      console.log('%c📥 Received:', 'color: #34d399; font-weight: bold;', redactSensitive(data));
      console.groupEnd();
    }).catch(() => {
      console.log(
        `%c[API] ${isOk ? '✔' : '✖'} ${method} ${shortUrl} → ${response.status} (${duration}ms)`,
        style
      );
    });

    return response;
  } catch (error) {
    const duration = Math.round(performance.now() - startTime);
    console.error(`[API] ✖ ${method} ${shortUrl} → NETWORK ERROR (${duration}ms)`, error);
    throw error;
  }
};


/**
 * Handle fetch response
 */
function clearAuthAndRedirectToLogin() {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userId');
    localStorage.removeItem('userName');
    localStorage.removeItem('gxId');
  } catch {
    // ignore
  }

  // Best-effort redirect. App uses react-router, but we can still redirect
  // because this is called from anywhere (including async API handlers).
  try {
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  } catch {
    // ignore
  }
}

// When a token becomes valid right after login, the app may fire a few
// background requests immediately. If one of those hits 401/403 with the
// previous/empty token, we don't want to immediately clear auth.
function isLikelyPostLoginTokenRace() {
  try {
    const lastLoginAt = Number(localStorage.getItem('lastLoginAt') || '0');
    if (!lastLoginAt) return false;
    return Date.now() - lastLoginAt < 5000; // 5s grace window
  } catch {
    return false;
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const defaultStatusMessages: Record<number, string> = {
      400: 'Bad Request',
      401: 'Unauthorized',
      403: 'Forbidden',
      404: 'Not Found',
      408: 'Request Timeout',
      409: 'Conflict',
      422: 'Unprocessable Entity',
      429: 'Too Many Requests',
      500: 'Internal Server Error',
      502: 'Bad Gateway',
      503: 'Service Unavailable',
      504: 'Gateway Timeout',
    };
    const fallbackMessage = defaultStatusMessages[response.status] || response.statusText || `Request failed with status ${response.status}`;
    let errorMessage = data.error || data.message || fallbackMessage;

    const normalized = String(errorMessage || '').toLowerCase();
    const isLoginRequest = response.url && response.url.includes('/auth/login');
    // A 403 means the current user is authenticated but is not allowed to
    // perform this action. Do not treat it as an expired session: doing so
    // logs a telecaller out when lead promotion is denied by permissions.
    const isExplicitTokenFailure =
      normalized.includes('invalid token') ||
      normalized.includes('invalid tocken') ||
      normalized.includes('session expired');
    const isInvalidToken =
      !isLoginRequest && (response.status === 401 || isExplicitTokenFailure);

    if (isInvalidToken) {
      errorMessage = 'The session expired. Please log in again.';

      // Avoid immediate logout redirect right after a successful login.
      // Let the page/app handle the error and/or retry with the new token.
      if (!isLikelyPostLoginTokenRace()) {
        clearAuthAndRedirectToLogin();
      }
    }

    if (response.status === 429) {
      toast.error('Too Many Requests. Please try again later.');
    }

    const apiError: any = new Error(errorMessage);
    if (data.code) apiError.code = data.code;
    throw apiError;
  }
  return data;
}




// ----------------------------------------------------
// 1. Authentication
// ----------------------------------------------------

export const authApi = {
  register: async (data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  login: async (data: { gxId?: string; email?: string; password: string; consultancyShortCode?: string; workspaceSlug?: string }) => {
    const res = await apiFetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result: any = await handleResponse(res);

    // Auto-save token by checking multiple possible payload locations
    const extractedToken = result.token || (result.data && result.data.token) || result.access_token || (result.data && result.data.accessToken);
    if (extractedToken) {
      localStorage.setItem('token', extractedToken);
      // used to prevent immediate logout redirect due to post-login background requests
      localStorage.setItem('lastLoginAt', String(Date.now()));
    }


    // Save userId and userRole if present
    const user = result.user || (result.data && result.data.user);
    if (user) {
      if (user._id) localStorage.setItem('userId', user._id);
      if (user.role) localStorage.setItem('userRole', user.role);
    }

    return { ...result, token: extractedToken || result.token };
  },

  logout: async () => {
    try {
      await apiFetch(`${BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: getHeaders(),
      });
    } catch (error) {
      // Silently fail logout on server
    }
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userId');
  },

  changePassword: async (data: { oldPassword: string; newPassword: string }) => {
    const res = await apiFetch(`${BASE_URL}/auth/change-password`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  forgotPassword: async (data: { identifier: string }) => {
    const res = await apiFetch(`${BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  verifyOtp: async (data: { identifier: string; otp: string }) => {
    const res = await apiFetch(`${BASE_URL}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  resetPassword: async (data: { identifier: string; otp: string; newPassword: string }) => {
    const res = await apiFetch(`${BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  /**
   * Force logout from all devices using credentials (no auth token required).
   * Called from the login page when the user sees the "already logged in" message.
   */
  forceLogout: async (data: { identifier: string; password: string; workspaceSlug?: string; consultancyShortCode?: string }) => {
    const res = await apiFetch(`${BASE_URL}/auth/force-logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },
};

export const onboardingApi = {
  createWorkspace: async (data: Record<string, string>) => {
    // This response contains a one-time temporary password; bypass the generic
    // API logger so credentials are never written to the browser console.
    const res = await fetch(`${BASE_URL}/auth/onboarding`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(result.message || `Request failed with status ${res.status}`);
    return result;
  },
};

export const workspaceApi = {
  getPublicConfig: async (slug: string) => {
    const res = await apiFetch(`${BASE_URL}/workspaces/${encodeURIComponent(slug)}`);
    return handleResponse(res);
  },
  verifyMembership: async (slug: string) => {
    const res = await apiFetch(`${BASE_URL}/workspaces/${encodeURIComponent(slug)}/membership`, { headers: getHeaders() });
    const result: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error: any = new Error(result.message || `Request failed with status ${res.status}`);
      error.status = res.status;
      error.code = result.code;
      throw error;
    }
    return result;
  },
};

export const workspaceSubscriptionApi = {
  getPublicPlans: async () => {
    const res = await apiFetch(`${BASE_URL}/subscriptions/workspace-plans`, { method: 'GET' });
    return handleResponse(res);
  },
  getOverview: async () => {
    const res = await apiFetch(`${BASE_URL}/subscriptions/workspace`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
  createOrder: async (plan: string) => {
    const res = await apiFetch(`${BASE_URL}/subscriptions/workspace/order`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ plan }),
    });
    return handleResponse(res);
  },
  verifyPayment: async (data: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) => {
    const res = await apiFetch(`${BASE_URL}/subscriptions/workspace/verify`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },
  recordFailure: async (razorpayOrderId: string, failure: { paymentId?: string; code?: string; description?: string; reason?: string; source?: string; step?: string }) => {
    const res = await apiFetch(`${BASE_URL}/subscriptions/workspace/failure`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ razorpayOrderId, failure }),
    });
    return handleResponse(res);
  },
  getInvoice: async (paymentId: string): Promise<Blob> => {
    const res = await apiFetch(`${BASE_URL}/subscriptions/workspace/${encodeURIComponent(paymentId)}/invoice`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!res.ok) await handleResponse(res);
    return res.blob();
  },
  saveGstin: async (gstin: string, billingAddress = "") => {
    const res = await apiFetch(`${BASE_URL}/subscriptions/workspace/gstin`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ gstin, billingAddress }),
    });
    return handleResponse(res);
  },
};

export const publicPlatformApi = {
  getMaintenanceStatus: async () => {
    const res = await apiFetch(`${BASE_URL}/platform/maintenance-status`, { method: "GET" });
    return handleResponse(res);
  },
  submitContact: async (data: { name: string; email: string; phone?: string; company?: string; subject: string; message: string; website?: string }) => {
    const res = await apiFetch(`${BASE_URL}/admin/contact`, { method: "POST", headers: getHeaders(), body: JSON.stringify(data) });
    return handleResponse(res);
  },
};

export const aiCallingApi = {
  getSettings: async () => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/settings`, { method: "GET", headers: getHeaders() })),
  getWaitlistStatus: async () => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/waitlist`, { method: "GET", headers: getHeaders() })),
  joinWaitlist: async () => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/waitlist`, { method: "POST", headers: getHeaders(), body: JSON.stringify({}) })),
  saveSetup: async (data: { businessNature: string; conversationStyle: string; providerName: "managed" | "external"; phoneNumber: string; numberReady: boolean; profileId: string; monthlyBudget: number }) => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/setup`, { method: "PUT", headers: getHeaders(), body: JSON.stringify(data) })),
  createWalletOrder: async (amount: number) => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/wallet/orders`, { method: "POST", headers: getHeaders(), body: JSON.stringify({ amount }) })),
  verifyWalletPayment: async (data: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/wallet/verify`, { method: "POST", headers: getHeaders(), body: JSON.stringify(data) })),
  listBatches: async () => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/batches`, { method: "GET", headers: getHeaders() })),
  queueBatch: async (data: { leadIds: string[]; profileId: string; script: string; consentConfirmed: boolean }) => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/batches`, { method: "POST", headers: getHeaders(), body: JSON.stringify(data) })),
  listCalls: async () => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/calls`, { method: "GET", headers: getHeaders() })),
  callLead: async (leadId: string, data: { profileId: string; script: string; consentConfirmed: boolean }) => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/calls/${encodeURIComponent(leadId)}`, { method: "POST", headers: getHeaders(), body: JSON.stringify(data) })),
  scheduleLeadCall: async (data: { leadId: string; profileId: string; script: string; scheduledAt: string; consentConfirmed: boolean }) => handleResponse(await apiFetch(`${BASE_URL}/ai-calling/calls/schedule`, { method: "POST", headers: getHeaders(), body: JSON.stringify(data) })),
};

// ----------------------------------------------------
// 2. User & Agent Management
// ----------------------------------------------------

export const userApi = {
  getProfile: async () => {
    const res = await apiFetch(`${BASE_URL}/user/profile`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  updateProfile: async (data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/user/profile`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  getTelecallers: async () => {
    const res = await apiFetch(`${BASE_URL}/user/telecallers`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getVisaAgents: async () => {
    const res = await apiFetch(`${BASE_URL}/user/visa-agents`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },



  createAgent: async (data: FormData | Record<string, any>) => {
    const isFormData = data instanceof FormData;
    const headers: Record<string, string> = getHeaders() as Record<string, string>;

    if (isFormData) {
      delete headers['Content-Type'];
    }

    const res = await apiFetch(`${BASE_URL}/user/agent`, {
      method: 'POST',
      headers,
      body: isFormData ? data : JSON.stringify(data),
    });
    return handleResponse(res);
  },

  createAgentManager: async (data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/user/agent-manager`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  createTelecaller: async (data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/user/telecaller`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  createVisaAgent: async (data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/user/visa-agent`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  createVisaClient: async (data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/user/visa-client`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  deleteUser: async (id: string) => {
    const res = await apiFetch(`${BASE_URL}/user/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  updateAgentStatus: async (id: string, agentStatus: 'confirmed' | 'Closed' | 'Revisit') => {
    const res = await apiFetch(`${BASE_URL}/user/agent/${id}/status`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ agentStatus }),
    });
    return handleResponse(res);
  },

  getSubordinates: async () => {
    const res = await apiFetch(`${BASE_URL}/user/subordinates`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getAgentManagers: async () => {
    const res = await apiFetch(`${BASE_URL}/user/agent-managers`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getAgentManagerById: async (id: string) => {
    const res = await apiFetch(`${BASE_URL}/user/agent-manager/${id}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getAgents: async () => {
    const res = await apiFetch(`${BASE_URL}/user/agents`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getAgentById: async (id: string) => {
    const res = await apiFetch(`${BASE_URL}/user/agent/${id}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  updateAgentProfile: async (data: FormData) => {
    const headers: Record<string, string> = getHeaders() as Record<string, string>;
    delete headers['Content-Type'];

    const res = await apiFetch(`${BASE_URL}/user/agent/update-profile`, {
      method: 'PATCH',
      headers,
      body: data,
    });
    return handleResponse(res);
  },
};

// ----------------------------------------------------
// 3. Lead Management
// ----------------------------------------------------

export const leadApi = {
  getLeads: async () => {
    const res = await apiFetch(`${BASE_URL}/leads`, {
      method: "GET",
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  createLead: async (data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/leads/`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  updateLeadStatus: async (id: string, data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/leads/${id}/status`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  getMyLeads: async () => {
    const res = await apiFetch(`${BASE_URL}/leads/my`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getLeadQueue: async () => {
    const res = await apiFetch(`${BASE_URL}/leads/queue`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getLeadById: async (id: string) => {
    const res = await apiFetch(`${BASE_URL}/leads/${id}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  deleteLead: async (id: string) => {
    const res = await apiFetch(`${BASE_URL}/leads/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  bulkUpload: async (file: File, telecallerId?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (telecallerId) formData.append('telecallerId', telecallerId);

    const headers: any = getHeaders();
    delete headers['Content-Type'];

    const res = await apiFetch(`${BASE_URL}/leads/bulk-upload`, {
      method: 'POST',
      headers,
      body: formData,
    });
    return handleResponse(res);
  },

  bulkAssign: async (leadIds: string[], telecallerId: string) => {
    const res = await apiFetch(`${BASE_URL}/leads/bulk-assign`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ leadIds, telecallerId }),
    });
    return handleResponse(res);
  },
};

// ----------------------------------------------------
// 4. Student Pipeline System
// ----------------------------------------------------

export const studentApi = {
  createStudent: async (data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/student`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  updateStudentStage: async (id: string, data: { stage: string; notes?: string }) => {
    const res = await apiFetch(`${BASE_URL}/student/${id}/stage`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  uploadDocument: async (id: string, data: FormData | { name: string; url: string; type: string }) => {
    const isFormData = data instanceof FormData;
    const headers: Record<string, string> = getHeaders() as Record<string, string>;

    if (isFormData) {
      delete headers['Content-Type'];
    }

    const res = await apiFetch(`${BASE_URL}/student/${id}/document`, {
      method: 'POST',
      headers,
      body: isFormData ? data : JSON.stringify(data),
    });
    return handleResponse(res);
  },

  getStudents: async () => {
    const res = await apiFetch(`${BASE_URL}/student`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getStudent: async (id: string) => {
    const res = await apiFetch(`${BASE_URL}/student/${id}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  updateStudent: async (id: string, data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/student/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  sendMessage: async (id: string, data: { message: string }) => {
    const res = await apiFetch(`${BASE_URL}/student/${id}/message`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  requestDocument: async (id: string, data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/student/${id}/request-documents`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  deleteStudent: async (id: string) => {
    const res = await apiFetch(`${BASE_URL}/student/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  jobs: {
    getOpen: async () => {
      const res = await apiFetch(`${BASE_URL}/student/jobs`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    apply: async (id: string, data: { resumeUrl: string; coverLetter: string }) => {
      const res = await apiFetch(`${BASE_URL}/student/jobs/${id}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    getApplications: async () => {
      const res = await apiFetch(`${BASE_URL}/student/applications`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    chat: {
      getMessages: async (applicationId: string) => {
        const res = await apiFetch(`${BASE_URL}/student/applications/${applicationId}/chat`, {
          method: 'GET',
          headers: getHeaders(),
        });
        return handleResponse(res);
      },
      sendMessage: async (applicationId: string, data: { message: string }) => {
        const res = await apiFetch(`${BASE_URL}/student/applications/${applicationId}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getHeaders() },
          body: JSON.stringify(data),
        });
        return handleResponse(res);
      }
    }
  }
};

// ----------------------------------------------------
// 4.5 Counsellor Dashboard & Operations
// ----------------------------------------------------

export const counsellorApi = {
  getProfile: async () => {
    const res = await apiFetch(`${BASE_URL}/counsellor/profile`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
  getStats: async () => {
    const res = await apiFetch(`${BASE_URL}/counsellor/dashboard/stats`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
  getUrgentActions: async () => {
    const res = await apiFetch(`${BASE_URL}/counsellor/dashboard/urgent-actions`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
  getPipeline: async () => {
    const res = await apiFetch(`${BASE_URL}/counsellor/dashboard/pipeline`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
  getMyStudents: async (params: Record<string, any> = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await apiFetch(`${BASE_URL}/counsellor/students?${query}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
  createStudent: async (data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/counsellor/students`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },
  sendMessage: async (id: string, data: { message: string }) => {
    const res = await apiFetch(`${BASE_URL}/student/${id}/message`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },
};

// ----------------------------------------------------
// 5. Visa Processing Tracking
// ----------------------------------------------------

export const visaApi = {
  initTracker: async (data: { studentId: string; gxId: string; country: string }) => {
    const res = await apiFetch(`${BASE_URL}/visa/`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  updateTracker: async (id: string, data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/visa/${id}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  getTracker: async (studentId: string) => {
    const res = await apiFetch(`${BASE_URL}/visa/${studentId}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
};

// ----------------------------------------------------
// 6. Payment Module (Razorpay)
// ----------------------------------------------------

export const paymentApi = {
  // Payment Requests (Staff only)
  createRequest: async (data: { studentId: string; gxId: string; title: string; amount: number; description?: string; dueDate?: string }) => {
    const res = await apiFetch(`${BASE_URL}/payment/request`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  // My Requests (Student only)
  getMyRequests: async () => {
    const res = await apiFetch(`${BASE_URL}/payment/my-requests`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  // Razorpay Integration
  createOrder: async (data: { studentId: string; gxId: string; amount: number; description: string; requestId?: string }) => {
    const res = await apiFetch(`${BASE_URL}/payment/order`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  verifyPayment: async (data: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) => {
    const res = await apiFetch(`${BASE_URL}/payment/verify`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },
};

// ----------------------------------------------------
// 7. Performance & Activity Tracking
// ----------------------------------------------------

export const activityApi = {
  sendHeartbeat: async () => {
    const res = await apiFetch(`${BASE_URL}/activity/heartbeat`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({}),
    });
    return handleResponse(res);
  },

  startTask: async (taskName: string) => {
    const res = await apiFetch(`${BASE_URL}/activity/task/start`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ taskName }),
    });
    return handleResponse(res);
  },

  endTask: async (taskId: string, productivityScore?: number) => {
    const res = await apiFetch(`${BASE_URL}/activity/task/end/${taskId}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ productivityScore }),
    });
    return handleResponse(res);
  },

  logActivity: async (data: { action: string; metadata?: any }) => {
    const res = await apiFetch(`${BASE_URL}/activity/log`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },
};

// ----------------------------------------------------
// 8. Analytics
// ----------------------------------------------------

export const analyticsApi = {
  getConversion: async () => {
    const res = await apiFetch(`${BASE_URL}/analytics/conversion`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getAdminDashboard: async () => {
    const res = await apiFetch(`${BASE_URL}/analytics/admin-dashboard`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getTelecallerEvaluation: async (params: { startDate: string; endDate: string; telecallerId: string }) => {
    const query = new URLSearchParams(params).toString();
    const res = await apiFetch(`${BASE_URL}/analytics/telecaller?${query}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getRevenue: async () => {
    const res = await apiFetch(`${BASE_URL}/analytics/revenue`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getPerformance: async () => {
    const res = await apiFetch(`${BASE_URL}/analytics/performance`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
};

export const supportApi = {
  getOffers: async () => {
    const res = await apiFetch(`${BASE_URL}/offer`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getWebinars: async () => {
    const res = await apiFetch(`${BASE_URL}/webinar/student`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  createWebinar: async (data: any) => {
    const res = await apiFetch(`${BASE_URL}/webinar`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },
};

// ----------------------------------------------------
// 10. Global Broadcast Configuration
// ----------------------------------------------------

export const configApi = {
  setCommissionRate: async (data: { country: string; percentage: number; flatFee: number }) => {
    const res = await apiFetch(`${BASE_URL}/commission/rate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  createOffer: async (data: { title: string; description: string; countryTarget?: string; isActive?: boolean; expiresAt?: string }) => {
    const res = await apiFetch(`${BASE_URL}/offer`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  createWebinar: async (data: { title: string; topicType: string; meetingLink: string; scheduledFor: string }) => {
    const res = await apiFetch(`${BASE_URL}/webinar`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },
};
// ----------------------------------------------------
// 11. Admin Specific APIs
// ----------------------------------------------------

const ADMIN_BASE_URL = `${BASE_URL}/admin`;

export interface SystemHealthResponse {
  success: boolean;
  status: string;
  timestamp: string;
  data: {
    platform: {
      status: string;
      service: string;
      environment: string;
      nodeVersion: string;
      uptimeSeconds: number;
    };
    adminApi: { status: string };
    database: { status: string; latencyMs: number };
    backgroundJobs: {
      status: string;
      notificationQueue: string;
      scheduledJobsInitialized: boolean;
      initializedAt: string;
    };
    paymentIntegration: {
      status: string;
      check: string;
      provider: string;
    };
    messagingIntegration: {
      status: string;
      email: { status: string; check: string };
      whatsapp: { status: string; check: string };
      webPush: { status: string; check: string };
    };
    fileStorage: {
      status: string;
      check: string;
      provider: string;
    };
  };
}

export interface PlatformDashboardResponse {
  success: boolean;
  timestamp: string;
  data: {
    metrics: {
      totalConsultancies: number;
      payingCustomers: number;
      trials: number;
      totalPlatformUsers: number;
      mrr: number;
      arr: number;
      leads: number;
      students: number;
    };
    growth: Array<{ month: string; newConsultancies: number; payingCustomers: number; saasRevenue: number }>;
    customers: Array<{
      consultancyId: string;
      name: string;
      shortCode: string;
      plan: string;
      mrr: number;
      currency: string;
      users: number;
      activeUsers: number;
      lastActivityAt: string | null;
      health: string;
      risk: string | null;
      createdAt: string;
    }>;
    alerts: Array<{ consultancyId: string; consultancy: string; message: string; severity: string }>;
    revenue: { saasMrr: number; currency: string; tenantProcessedVolume: number; tenantCurrency: string };
    activity: Array<{ action: string; module: string; timestamp: string; consultancy: string }>;
    definitions: { mrr: string; saasRevenue: string; tenantProcessedVolume: string; activity: string };
  };
}

export interface PlatformConsultancyListItem {
  consultancyId: string;
  name: string;
  shortCode: string;
  slug: string;
  slugUrl: string;
  status: string;
  subscriptionPlan: string | null;
  subscriptionActivatedAt: string | null;
  subscriptionDueDate: string | null;
  totalUsers: number;
  contactNumber: string | null;
  adminEmail: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformConsultancyListResponse {
  success: boolean;
  data: PlatformConsultancyListItem[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export interface PlatformSignupItem extends PlatformConsultancyListItem {
  requestedPlan?: string | null;
  planRequestStatus?: string | null;
  trialStatus?: "Active" | "Expired" | "No due date" | "Suspended" | null;
  trialDaysRemaining?: number | null;
  activeUsers?: number;
  lastActivityAt?: string | null;
  mrr?: number;
  currency?: string;
  customerStatus?: string;
  risk?: string | null;
}

export interface PlatformSignupResponse {
  success: boolean;
  data: PlatformSignupItem[];
  pagination: { page: number; limit: number; total: number; pages: number };
  windowDays?: number;
}

export interface PlatformInvoiceItem {
  paymentId: string;
  invoiceNumber: string;
  consultancyId: string;
  consultancyName: string;
  workspaceCode: string;
  userName: string;
  email: string;
  phone: string;
  plan: string;
  amount: number;
  currency: string;
  paymentIdReference: string;
  paidAt: string;
  periodStartsAt: string | null;
  periodEndsAt: string | null;
  invoiceEmailStatus: "pending" | "sending" | "sent" | "failed";
  invoiceEmailSentAt: string | null;
  invoiceEmailError: string;
}

export interface PlatformInvoicesResponse {
  success: boolean;
  data: PlatformInvoiceItem[];
  summary: { invoiceCount: number; paidRevenue: number; currency: string };
  pagination: { page: number; limit: number; total: number; pages: number };
}

export const adminApi = {
  workspaceIntegrations: {
    get: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/workspace-integrations`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
    update: async (integrations: Record<string, Record<string, string | number>>) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/workspace-integrations`, { method: "PUT", headers: getHeaders(), body: JSON.stringify({ integrations }) });
      return handleResponse(res);
    },
    startGoogleOAuth: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/workspace-integrations/email/google/start`, { method: "POST", headers: getHeaders() });
      return handleResponse(res);
    },
    startMetaEmbeddedSignup: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/workspace-integrations/whatsapp/meta/start`, { method: "POST", headers: getHeaders() });
      return handleResponse(res);
    },
    finishMetaEmbeddedSignup: async (data: { code: string; state: string; wabaId: string; phoneNumberId: string; businessId?: string; flowEvent: string; pin?: string }) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/workspace-integrations/whatsapp/meta/finish`, { method: "POST", headers: getHeaders(), body: JSON.stringify(data) });
      return handleResponse(res);
    },
    simulateMetaSignup: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/workspace-integrations/whatsapp/meta/demo`, { method: "POST", headers: getHeaders() });
      return handleResponse(res);
    },
    finishGoogleOAuth: async (code: string, state: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/workspace-integrations/email/google/finish`, { method: "POST", headers: getHeaders(), body: JSON.stringify({ code, state }) });
      return handleResponse(res);
    },
    test: async (provider: "email" | "whatsapp") => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/workspace-integrations/${provider}/test`, { method: "POST", headers: getHeaders() });
      return handleResponse(res);
    },
    remove: async (provider: "email" | "whatsapp") => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/workspace-integrations/${provider}`, { method: "DELETE", headers: getHeaders() });
      return handleResponse(res);
    },
  },
  platformSignups: {
    list: async (options: { page?: number; limit?: number; days?: number } = {}): Promise<PlatformSignupResponse> => {
      const query = new URLSearchParams();
      if (options.page) query.set("page", String(options.page));
      if (options.limit) query.set("limit", String(options.limit));
      if (options.days) query.set("days", String(options.days));
      const suffix = query.size ? `?${query.toString()}` : "";
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-signups${suffix}`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
  },
  platformTrials: {
    list: async (options: { page?: number; limit?: number } = {}): Promise<PlatformSignupResponse> => {
      const query = new URLSearchParams();
      if (options.page) query.set("page", String(options.page));
      if (options.limit) query.set("limit", String(options.limit));
      const suffix = query.size ? `?${query.toString()}` : "";
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-trials${suffix}`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
  },
  platformCustomers: {
    list: async (segment: "active" | "inactive" | "suspended-churned", options: { page?: number; limit?: number } = {}): Promise<PlatformSignupResponse> => {
      const query = new URLSearchParams();
      if (options.page) query.set("page", String(options.page));
      if (options.limit) query.set("limit", String(options.limit));
      const suffix = query.size ? `?${query.toString()}` : "";
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-customers/${segment}${suffix}`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
  },
  consultancies: {
    list: async (options: { page?: number; limit?: number; search?: string; status?: string } = {}): Promise<PlatformConsultancyListResponse> => {
      const query = new URLSearchParams();
      if (options.page) query.set("page", String(options.page));
      if (options.limit) query.set("limit", String(options.limit));
      if (options.search) query.set("search", options.search);
      if (options.status) query.set("status", options.status);
      const suffix = query.size ? `?${query.toString()}` : "";
      const res = await apiFetch(`${ADMIN_BASE_URL}/consultancies${suffix}`, {
        method: "GET",
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
  },
  platformDashboard: {
    get: async (options: { months?: number; customerLimit?: number } = {}): Promise<PlatformDashboardResponse> => {
      const query = new URLSearchParams();
      if (options.months) query.set("months", String(options.months));
      if (options.customerLimit) query.set("customerLimit", String(options.customerLimit));
      const suffix = query.size ? `?${query.toString()}` : "";
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-dashboard${suffix}`, {
        method: "GET",
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
  },
  platformInvoices: {
    list: async (options: { page?: number; limit?: number; search?: string } = {}): Promise<PlatformInvoicesResponse> => {
      const query = new URLSearchParams();
      if (options.page) query.set("page", String(options.page));
      if (options.limit) query.set("limit", String(options.limit));
      if (options.search) query.set("search", options.search);
      const suffix = query.size ? `?${query.toString()}` : "";
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-invoices${suffix}`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
    download: async (paymentId: string): Promise<Blob> => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-invoices/${encodeURIComponent(paymentId)}/download`, { method: "GET", headers: getHeaders() });
      if (!res.ok) await handleResponse(res);
      return res.blob();
    },
  },
  platformSubscriptions: {
    list: async (options: { page?: number; limit?: number; search?: string } = {}) => {
      const query = new URLSearchParams();
      if (options.page) query.set("page", String(options.page));
      if (options.limit) query.set("limit", String(options.limit));
      if (options.search) query.set("search", options.search);
      const suffix = query.size ? `?${query.toString()}` : "";
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-subscriptions${suffix}`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
    listPlans: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-subscription-plans`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
    updatePlan: async (name: string, price: number | null) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-subscription-plans/${encodeURIComponent(name)}`, {
        method: "PATCH", headers: getHeaders(), body: JSON.stringify({ price }),
      });
      return handleResponse(res);
    },
  },
  platformAICallProfiles: {
    list: async (consultancyId?: string) => {
      const query = consultancyId ? `?consultancyId=${encodeURIComponent(consultancyId)}` : "";
      return handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-ai-calling/profiles${query}`, { method: "GET", headers: getHeaders() }));
    },
    create: async (data: Record<string, string>) => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-ai-calling/profiles`, { method: "POST", headers: getHeaders(), body: JSON.stringify(data) })),
    remove: async (profileId: string) => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-ai-calling/profiles/${encodeURIComponent(profileId)}`, { method: "DELETE", headers: getHeaders() })),
  },
  platformFailedPayments: {
    list: async (options: { page?: number; limit?: number; search?: string } = {}) => {
      const query = new URLSearchParams();
      if (options.page) query.set("page", String(options.page));
      if (options.limit) query.set("limit", String(options.limit));
      if (options.search) query.set("search", options.search);
      const suffix = query.size ? `?${query.toString()}` : "";
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-failed-payments${suffix}`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
  },
  platformIntegrations: {
    list: async (channel: "email" | "whatsapp", options: { page?: number; limit?: number; search?: string } = {}) => {
      const query = new URLSearchParams({ channel });
      if (options.page) query.set("page", String(options.page));
      if (options.limit) query.set("limit", String(options.limit));
      if (options.search) query.set("search", options.search);
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-integrations?${query.toString()}`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
  },
  platformInvoiceSettings: {
    get: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-invoice-settings`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
    update: async (settings: { companyName: string; cinNumber: string; gstinNumber: string; address: string; logoDataUrl: string; signatureDataUrl: string }) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-invoice-settings`, { method: "PUT", headers: getHeaders(), body: JSON.stringify(settings) });
      return handleResponse(res);
    },
  },
  platformMaintenance: {
    get: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-maintenance`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
    update: async (data: { enabled: boolean; message: string }) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-maintenance`, { method: "PUT", headers: getHeaders(), body: JSON.stringify(data) });
      return handleResponse(res);
    },
  },
  platformFeatureSettings: {
    get: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-feature-settings`, { method: "GET", headers: getHeaders() });
      return handleResponse(res);
    },
    update: async (data: { flags?: Array<{ key: string; enabled: boolean }>; planLimits?: Array<{ plan: string; maxUsers: number | null }> }) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/platform-feature-settings`, { method: "PUT", headers: getHeaders(), body: JSON.stringify(data) });
      return handleResponse(res);
    },
  },
  platformActivity: {
    list: async (limit = 50) => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-activity?limit=${limit}`, { method: "GET", headers: getHeaders() })),
  },
  platformBackgroundJobs: {
    get: async () => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-background-jobs`, { method: "GET", headers: getHeaders() })),
  },
  platformApiLogs: {
    list: async (options: { page?: number; limit?: number; status?: string; method?: string } = {}) => {
      const query = new URLSearchParams();
      Object.entries(options).forEach(([key, value]) => { if (value) query.set(key, String(value)); });
      return handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-api-logs?${query.toString()}`, { method: "GET", headers: getHeaders() }));
    },
  },
  platformAuditActivity: {
    list: async (limit = 100) => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-audit-activity?limit=${limit}`, { method: "GET", headers: getHeaders() })),
  },
  platformSessions: {
    list: async (options: { page?: number; limit?: number; suspicious?: boolean } = {}) => {
      const query = new URLSearchParams();
      Object.entries(options).forEach(([key, value]) => { if (value !== undefined) query.set(key, String(value)); });
      return handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-sessions?${query.toString()}`, { method: "GET", headers: getHeaders() }));
    },
  },
  platformAdmins: {
    list: async () => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-admins`, { method: "GET", headers: getHeaders() })),
    update: async (userId: string, data: { isActive?: boolean; isLocked?: boolean }) => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-admins/${encodeURIComponent(userId)}`, { method: "PATCH", headers: getHeaders(), body: JSON.stringify(data) })),
  },
  platformSaaSAnalytics: {
    get: async (months = 12) => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-saas-analytics?months=${months}`, { method: "GET", headers: getHeaders() })),
  },
  platformCrmAnalytics: {
    get: async (months = 12) => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-crm-analytics?months=${months}`, { method: "GET", headers: getHeaders() })),
  },
  platformSupportTickets: {
    list: async (options: { page?: number; limit?: number; status?: string } = {}) => {
      const query = new URLSearchParams();
      Object.entries(options).forEach(([key, value]) => { if (value) query.set(key, String(value)); });
      return handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-support-tickets?${query.toString()}`, { method: "GET", headers: getHeaders() }));
    },
    update: async (ticketId: string, data: { status?: string; priority?: string; response?: string }) => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/platform-support-tickets/${encodeURIComponent(ticketId)}`, { method: "PATCH", headers: getHeaders(), body: JSON.stringify(data) })),
    create: async (data: { subject: string; description: string; category?: "support" | "feature_request" }) => handleResponse(await apiFetch(`${ADMIN_BASE_URL}/support-tickets`, { method: "POST", headers: getHeaders(), body: JSON.stringify(data) })),
  },
  systemHealth: {
    get: async (): Promise<SystemHealthResponse> => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/system-health`, {
        method: "GET",
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
  },
  companyDocuments: {
    upload: async (data: FormData) => {
      const headers = getHeaders() as Record<string, string>;
      delete headers['Content-Type'];
      const res = await apiFetch(`${ADMIN_BASE_URL}/documents/upload`, {
        method: 'POST',
        headers,
        body: data,
      });
      return handleResponse(res);
    },
    list: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/documents`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getById: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/documents/${id}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    delete: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/documents/${id}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  auth: {
    login: async (data: Record<string, any>) => {
      return authApi.login(data as any);
    },
    logout: async () => {
      await authApi.logout();
      try { localStorage.removeItem('isLocked'); } catch (e) { }
    },
    me: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/me`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },

  dashboard: {
    getSummary: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/dashboard/summary`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getCharts: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/dashboard/charts`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    exportCharts: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/dashboard/charts/export`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!res.ok) {
        throw new Error('Export failed');
      }
      return res.blob();
    }
  },

  users: {
    create: async (data: Record<string, any>) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/users`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${ADMIN_BASE_URL}/users?${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    get: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/users/${id}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    update: async (id: string, data: Record<string, any>) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/users/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    updateCredentials: async (id: string, data: Record<string, any>) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/users/${id}/update-credentials`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    lockUser: async (id: string, isLocked: boolean) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/users/${id}/lock`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ isLocked }),
      });
      return handleResponse(res);
    },
    updateStatus: async (id: string, status: 'active' | 'inactive') => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/users/${id}/status`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      return handleResponse(res);
    },
    resetPassword: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/users/${id}/reset-password`, {
        method: 'POST',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  alumniManagers: {
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${ADMIN_BASE_URL}/alumni-managers?${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    create: async (data: { name: string; email: string; phone: string }) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/alumni-managers`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    getById: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/alumni-managers/${id}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    updateStatus: async (id: string, isActive: boolean) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/alumni-managers/${id}/status`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ isActive }),
      });
      return handleResponse(res);
    },
    getAnalytics: async (id: string, weeklyTarget?: number) => {
      const query = weeklyTarget !== undefined
        ? `?weeklyTarget=${encodeURIComponent(weeklyTarget)}`
        : '';
      const res = await apiFetch(`${ADMIN_BASE_URL}/alumni-managers/${id}/analytics${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },

  attendance: {
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${ADMIN_BASE_URL}/attendance?${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    get: async (userId: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/attendance/${userId}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getPerformance: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/performance`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    calculate: async (data: { startDate: string; endDate: string }) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/attendance/calculate`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    export: async (startDate: string, endDate: string) => {
      const query = new URLSearchParams({ startDate, endDate }).toString();
      const res = await apiFetch(`${ADMIN_BASE_URL}/attendance/export?${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!res.ok) {
        throw new Error('Export failed');
      }
      return res.blob();
    }
  },

  leads: {
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${ADMIN_BASE_URL}/leads?${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    get: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/leads/${id}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    assign: async (id: string, assignedTo: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/leads/${id}/assign`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ assignedTo }),
      });
      return handleResponse(res);
    },
    bulkUpload: async (file: File, telecallerId?: string) => {
      const formData = new FormData();
      formData.append('file', file);
      if (telecallerId) formData.append('telecallerId', telecallerId);
      const headers: Record<string, string> = getHeaders() as Record<string, string>;
      delete headers['Content-Type'];
      const res = await apiFetch(`${BASE_URL}/leads/bulk-upload`, {
        method: 'POST',
        headers,
        body: formData,
      });
      return handleResponse(res);
    },
    bulkAssign: async (leadIds: string[], telecallerId: string) => {
      const res = await apiFetch(`${BASE_URL}/leads/bulk-assign`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ leadIds, telecallerId }),
      });
      return handleResponse(res);
    },
    getAnalytics: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/leads/analytics`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },

  students: {
    getPendingRegistrations: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/pending-registrations`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    approveStudent: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/approve-student/${id}`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    rejectStudent: async (id: string, reason?: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/reject-student/${id}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ reason }),
      });
      return handleResponse(res);
    },
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${ADMIN_BASE_URL}/students?${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    get: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/students/${id}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    updateStage: async (id: string, stage: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/students/${id}/stage`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ stage }),
      });
      return handleResponse(res);
    },
    getPipeline: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/students/pipeline`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getIntakeStats: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/students/intake-stats`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },

  counsellors: {
    list: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/counsellors`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getAnalytics: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/counsellors/${id}/analytics`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    reassign: async (id: string, data: Record<string, any>) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/counsellors/${id}/reassign`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },

  telecallers: {
    list: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/telecallers`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getAnalytics: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/telecallers/${id}/analytics`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    reassign: async (id: string, data: Record<string, any>) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/telecallers/${id}/reassign`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },

  agents: {
    list: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/agents`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getSummary: async (params?: Record<string, any>) => {
      const query = params ? `?${new URLSearchParams(params).toString()}` : '';
      const res = await apiFetch(`${ADMIN_BASE_URL}/agents/summary${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getById: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/agents/${id}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getMap: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/agents/map`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getManagers: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/agent-managers`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    updateStatus: async (id: string, status: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/agents/${id}/status`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      return handleResponse(res);
    }
  },

  visa: {
    list: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/visa`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    updateStatus: async (id: string, status: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/visa/${id}/status`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      return handleResponse(res);
    }
  },

  payments: {
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${ADMIN_BASE_URL}/payments?${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getSummary: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/payments/summary`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    refund: async (id: string) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/payments/refund/${id}`, {
        method: 'POST',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },

  system: {
    getAlerts: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/alerts`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getDocuments: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/documents`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getMarketing: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/marketing`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getGamification: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/gamification/`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getOffers: async () => {
      const res = await apiFetch(`${BASE_URL}/offer`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    toggleOfferStatus: async (offerId: string, isActive: boolean) => {
      const res = await apiFetch(`${BASE_URL}/offer/${offerId}/activate`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ isActive }),
      });
      return handleResponse(res);
    },
    deleteOffer: async (offerId: string) => {
      const res = await apiFetch(`${BASE_URL}/offer/${offerId}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getAuditLogs: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/audit-logs`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getWeeklyReport: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/reports/weekly`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    broadcast: async (data: Record<string, any>) => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/notifications/broadcast`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    getSettings: async () => {
      const res = await apiFetch(`${ADMIN_BASE_URL}/settings`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  }

};

// ----------------------------------------------------
// 12. Agent Manager Specific APIs
// ----------------------------------------------------

const AM_BASE_URL = `${BASE_URL}/am`;

export const amApi = {
  profile: {
    get: async () => {
      const res = await apiFetch(`${AM_BASE_URL}/profile`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    update: async (data: Record<string, any>) => {
      const res = await apiFetch(`${AM_BASE_URL}/profile`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  auth: {
    changePassword: async (data: { oldPassword: string; newPassword: string }) => {
      const res = await apiFetch(`${AM_BASE_URL}/change-password`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  agents: {
    create: async (data: FormData | Record<string, any>) => {
      const isFormData = data instanceof FormData;
      const headers = getHeaders() as Record<string, string>;
      if (isFormData) {
        delete headers['Content-Type'];
      }
      const res = await apiFetch(`${AM_BASE_URL}/agents`, {
        method: 'POST',
        headers,
        body: isFormData ? data : JSON.stringify(data),
      });
      return handleResponse(res);
    },
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${AM_BASE_URL}/agents?${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    get: async (id: string) => {
      const res = await apiFetch(`${AM_BASE_URL}/agents/${id}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    update: async (id: string, data: Record<string, any>) => {
      const res = await apiFetch(`${AM_BASE_URL}/agents/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    updateStatus: async (id: string, agentStatus: string) => {
      const res = await apiFetch(`${BASE_URL}/user/agent/${id}/status`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ agentStatus }),
      });
      return handleResponse(res);
    },
    search: async (name: string) => {
      const res = await apiFetch(`${AM_BASE_URL}/agents/search?name=${encodeURIComponent(name)}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
  },
  students: {
    create: async (data: Record<string, any>) => {
      const res = await apiFetch(`${AM_BASE_URL}/students`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${AM_BASE_URL}/students?${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    get: async (id: string) => {
      const res = await apiFetch(`${AM_BASE_URL}/students/${id}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    update: async (id: string, data: Record<string, any>) => {
      const res = await apiFetch(`${AM_BASE_URL}/students/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  dashboard: {
    getSummary: async () => {
      const res = await apiFetch(`${AM_BASE_URL}/dashboard/summary`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  notifications: {
    list: async () => {
      const res = await apiFetch(`${AM_BASE_URL}/notifications`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  activity: {
    list: async () => {
      const res = await apiFetch(`${AM_BASE_URL}/activity`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  analytics: {
    getPerformance: async () => {
      const res = await apiFetch(`${AM_BASE_URL}/analytics/performance`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  followUps: {
    list: async () => {
      const res = await apiFetch(`${AM_BASE_URL}/followups`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!res.ok) return { data: [] };
      return handleResponse(res);
    },
    create: async (data: any) => {
      const res = await apiFetch(`${AM_BASE_URL}/followups`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      if (!res.ok) return { success: false };
      return handleResponse(res);
    },
    update: async (id: string, data: any) => {
      const res = await apiFetch(`${AM_BASE_URL}/followups/${id}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      if (!res.ok) return { success: false };
      return handleResponse(res);
    }
  },
  map: {
    getAgentLocations: async () => {
      const res = await apiFetch(`${AM_BASE_URL}/agents/map`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  }
};

// ----------------------------------------------------
// 12. Agent APIs
// ----------------------------------------------------

const AGENT_BASE_URL = `${BASE_URL}/agent`;

export const agentApi = {
  auth: {
    login: async (data: Record<string, any>) => {
      return authApi.login(data as any);
    },
    logout: async () => {
      await apiFetch(`${AGENT_BASE_URL}/logout`, { method: 'POST', headers: getHeaders() });
      localStorage.removeItem('token');
    },
    me: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/me`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    }
  },
  dashboard: {
    getSummary: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/dashboard/summary`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    getUpdates: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/dashboard/updates`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    }
  },
  students: {
    create: async (data: Record<string, any>) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/students`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${AGENT_BASE_URL}/students?${query}`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    get: async (id: string) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/students/${id}`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    update: async (id: string, data: Record<string, any>) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/students/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    getPipeline: async (id: string) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/students/${id}/pipeline`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    getStatusSummary: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/students/status-summary`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    }
  },
  leads: {
    create: async (data: Record<string, any>) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/leads`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${AGENT_BASE_URL}/leads?${query}`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
  },
  commissions: {
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${AGENT_BASE_URL}/commissions?${query}`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    getSummary: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/commissions/summary`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    }
  },
  businessProfile: {
    get: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/business-profile`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    update: async (data: Record<string, any>) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/business-profile`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    uploadBoardPhoto: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const headers: Record<string, string> = getHeaders() as Record<string, string>;
      delete headers['Content-Type'];
      const res = await apiFetch(`${AGENT_BASE_URL}/business-board-photo`, {
        method: 'POST',
        headers,
        body: formData,
      });
      return handleResponse(res);
    }
  },
  bankDetails: {
    get: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/bank-details`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    update: async (data: Record<string, any>) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/bank-details`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  mou: {
    upload: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const headers: Record<string, string> = getHeaders() as Record<string, string>;
      delete headers['Content-Type'];
      const res = await apiFetch(`${AGENT_BASE_URL}/mou/upload`, {
        method: 'POST',
        headers,
        body: formData,
      });
      return handleResponse(res);
    },
    get: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/mou`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    }
  },
  qrCode: {
    get: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/qr-code`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    getReferralLink: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/referral-link`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    }
  },
  offers: {
    getOffers: async () => {
      const res = await apiFetch(`${BASE_URL}/offer`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    getBenefits: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/benefits`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    }
  },
  notifications: {
    list: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/notifications`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    markRead: async (id: string) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/notifications/${id}/read`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  support: {
    contactAdmin: async (data: Record<string, any>) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/contact-admin`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    requestServiceDetails: async (data: Record<string, any>) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/request-service-details`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  search: {
    students: async (q: string) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/search/students?q=${encodeURIComponent(q)}`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    },
    business: async (q: string) => {
      const res = await apiFetch(`${AGENT_BASE_URL}/search/business?q=${encodeURIComponent(q)}`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    }
  },
  analytics: {
    get: async () => {
      const res = await apiFetch(`${AGENT_BASE_URL}/analytics`, { method: 'GET', headers: getHeaders() });
      return handleResponse(res);
    }
  }
};

// ----------------------------------------------------
// 14. Student Portal APIs
// ----------------------------------------------------
export const studentPortalApi = {
  auth: {
    register: async (data: Record<string, any>) => {
      const res = await apiFetch(`${BASE_URL}/student/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    login: async (data: Record<string, any>) => {
      return authApi.login(data as any);
    }
  },
  dashboard: {
    get: async () => {
      const res = await apiFetch(`${BASE_URL}/student/dashboard`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getAnnouncements: async () => {
      const res = await apiFetch(`${BASE_URL}/student/announcements`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getAlerts: async () => {
      const res = await apiFetch(`${BASE_URL}/student/alerts`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  pipeline: {
    get: async () => {
      const res = await apiFetch(`${BASE_URL}/student/pipeline`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  profile: {
    get: async () => {
      const res = await apiFetch(`${BASE_URL}/student/me`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    update: async (data: Record<string, any>) => {
      const res = await apiFetch(`${BASE_URL}/student/profile`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  documents: {
    getAll: async () => {
      const res = await apiFetch(`${BASE_URL}/student/documents`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    upload: async (data: FormData | Record<string, any>) => {
      const isFormData = data instanceof FormData;
      const headers: Record<string, string> = getHeaders() as Record<string, string>;

      if (isFormData) {
        delete headers['Content-Type'];
      }

      const res = await apiFetch(`${BASE_URL}/student/documents`, {
        method: 'POST',
        headers,
        body: isFormData ? data : JSON.stringify(data),
      });
      return handleResponse(res);
    },
    uploadDocument: async (id: string, data: FormData) => {
      const headers: Record<string, string> = getHeaders() as Record<string, string>;
      delete headers['Content-Type'];

      const res = await apiFetch(`${BASE_URL}/student/${id}/document`, {
        method: 'POST',
        headers,
        body: data,
      });
      return handleResponse(res);
    }
  },
  chat: {
    postMessage: async (id: string, data: { content: string }) => {
      const res = await apiFetch(`${BASE_URL}/student/${id}/message`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  visa: {
    getStatus: async () => {
      const res = await apiFetch(`${BASE_URL}/visa/my-status`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    uploadDocument: async (id: string, data: FormData | Record<string, any>) => {
      const isFormData = data instanceof FormData;
      const headers: Record<string, string> = getHeaders() as Record<string, string>;

      if (isFormData) {
        delete headers['Content-Type'];
      }

      const res = await apiFetch(`${BASE_URL}/visa/${id}/document`, {
        method: 'POST',
        headers,
        body: isFormData ? data : JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  subscription: {
    getPlans: async () => {
      const res = await apiFetch(`${BASE_URL}/student/subscriptions/plans`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    createOrder: async (data: { planId: string }) => {
      const res = await apiFetch(`${BASE_URL}/student/subscription/order`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    verifyPayment: async (data: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
      const res = await apiFetch(`${BASE_URL}/student/subscription/verify`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  payment: {
    getAll: async () => {
      const res = await apiFetch(`${BASE_URL}/student/payments`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getMyRequests: async () => {
      const res = await apiFetch(`${BASE_URL}/payment/my-requests`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    pay: async (paymentId: string) => {
      // If it's a request, we might want to pass it as requestId
      const res = await apiFetch(`${BASE_URL}/payment/order`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ requestId: paymentId })
      });
      return handleResponse(res);
    },
    verifyPayment: async (data: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
      const res = await apiFetch(`${BASE_URL}/payment/verify`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  alumni: {
    getServices: async () => {
      const res = await apiFetch(`${BASE_URL}/alumni/services/public`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    register: async (data: any) => {
      const res = await apiFetch(`${BASE_URL}/alumni/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    login: async (data: any) => {
      return authApi.login(data);
    },
    book: async (id: string) => {
      const res = await apiFetch(`${BASE_URL}/alumni/services/${id}/book`, {
        method: 'POST',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    chat: {
      getMessages: async (serviceId: string, studentId?: string) => {
        const query = studentId ? `?studentId=${studentId}` : '';
        const res = await apiFetch(`${BASE_URL}/alumni/chat/${serviceId}${query}`, {
          method: 'GET',
          headers: getHeaders(),
        });
        return handleResponse(res);
      },
      sendMessage: async (serviceId: string, message: string) => {
        const res = await apiFetch(`${BASE_URL}/alumni/chat/${serviceId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getHeaders() },
          body: JSON.stringify({ message }),
        });
        return handleResponse(res);
      },
      getAllThreads: async () => {
        const res = await apiFetch(`${BASE_URL}/alumni/chats`, {
          method: 'GET',
          headers: getHeaders(),
        });
        return handleResponse(res);
      }
    },
    initiatePayment: async (bookingId: string) => {
      const res = await apiFetch(`${BASE_URL}/alumni/services/payment/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ bookingId }),
      });
      return handleResponse(res);
    },
    verifyPayment: async (data: any) => {
      const res = await apiFetch(`${BASE_URL}/alumni/services/payment/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    completeService: async (bookingId: string) => {
      const res = await apiFetch(`${BASE_URL}/alumni/services/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ bookingId }),
      });
      return handleResponse(res);
    },
    getMyBookings: async () => {
      const res = await apiFetch(`${BASE_URL}/alumni/services/bookings/my`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  support: {
    getOffers: async () => {
      const res = await apiFetch(`${BASE_URL}/offer`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getWebinars: async () => {
      const res = await apiFetch(`${BASE_URL}/webinar/student`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  }
};

// ----------------------------------------------------
// 12. Visa Agent Specific APIs
// ----------------------------------------------------

const VISA_AGENT_BASE_URL = `${BASE_URL}/visa-agent`;

export const visaAgentApi = {
  me: async () => {
    const res = await apiFetch(`${VISA_AGENT_BASE_URL}/me`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
  dashboard: {
    getSummary: async () => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/dashboard/summary`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getUrgent: async () => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/dashboard/urgent`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  clients: {
    create: async (data: Record<string, any>) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    list: async (params: Record<string, any> = {}) => {
      const query = new URLSearchParams(params).toString();
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients?${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getById: async (id: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${id}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    update: async (id: string, data: Record<string, any>) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    getByCountry: async (country: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/by-country/${country}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getByVisa: async (visaType: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/by-visa/${visaType}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getPortalCredentials: async (id: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${id}/portal`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getDS160Credentials: async (id: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${id}/ds160`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  ds160: {
    create: async (clientId: string, data: { username: string; password?: string; confirmationNumber?: string }) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/ds160/create`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    updateStatus: async (clientId: string, status: 'pending' | 'submitted') => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/ds160/status`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      return handleResponse(res);
    },
    get: async (clientId: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/ds160`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  portal: {
    create: async (clientId: string, data: { portalName: string; portalUrl: string; username?: string; password?: string }) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/portal/create`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    get: async (clientId: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/portal`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  payments: {
    createOrder: async (clientId: string, data: { amount: number; paidBy: string }) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/payment/order`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    generateLink: async (clientId: string, data: Record<string, any>) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/payment/link`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    verify: async (clientId: string, data: Record<string, any>) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/payment/verify`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    getHistory: async (clientId: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/payments`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    syncLinkStatus: async (clientId: string, plId: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/payment/link/${plId}/sync`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  appointments: {
    setMonitoring: async (clientId: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/appointment/monitoring`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    book: async (clientId: string, data: { biometricDate: string; interviewDate: string; location: string }) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/appointment/booked`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    markBooked: async (clientId: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/appointment/booked`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status: 'booked' }),
      });
      return handleResponse(res);
    },
    setReschedule: async (clientId: string, data: { reschedule: boolean; notes: string }) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/appointment/reschedule`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    confirmSlot: async (clientId: string, status: 'Pending' | 'Confirmed') => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/slot-confirmation`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      return handleResponse(res);
    },
    uploadConfirmation: async (clientId: string, data: FormData) => {
      const headers: Record<string, string> = getHeaders() as Record<string, string>;
      delete headers['Content-Type'];
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/confirmation-page`, {
        method: 'POST',
        headers,
        body: data,
      });
      return handleResponse(res);
    }
  },
  screening: {
    updateBiometric: async (clientId: string, status: 'Pending' | 'Completed') => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/biometric-screening`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      return handleResponse(res);
    },
    updateInterview: async (clientId: string, status: 'Pending' | 'Completed') => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/interview-screening`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      return handleResponse(res);
    },
    updateResult: async (clientId: string, status: 'approved' | 'not_approved') => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/result`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      return handleResponse(res);
    },
    markDone: async (clientId: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/mark-done`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  documents: {
    uploadDS160: async (clientId: string, data: FormData) => {
      const headers: Record<string, string> = getHeaders() as Record<string, string>;
      delete headers['Content-Type'];
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/ds160/pdf`, {
        method: 'POST',
        headers,
        body: data,
      });
      return handleResponse(res);
    },
    list: async (clientId: string) => {
      const res = await apiFetch(`${VISA_AGENT_BASE_URL}/clients/${clientId}/documents`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  }
};

// ----------------------------------------------------
// 16. Appointments & Documents Modules
// ----------------------------------------------------

export const appointmentApi = {
  create: async (data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/appointments`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },
  list: async () => {
    const res = await apiFetch(`${BASE_URL}/appointments`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
  update: async (id: string, data: Record<string, any>) => {
    const res = await apiFetch(`${BASE_URL}/appointments/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },
  delete: async (id: string) => {
    const res = await apiFetch(`${BASE_URL}/appointments/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return handleResponse(res);
  }
};

export const documentApi = {
  upload: async (data: FormData) => {
    const headers: Record<string, string> = getHeaders() as Record<string, string>;
    delete headers['Content-Type'];
    const res = await apiFetch(`${BASE_URL}/documents/upload`, {
      method: 'POST',
      headers,
      body: data,
    });
    return handleResponse(res);
  },
  list: async (params: { studentId?: string } = {}) => {
    const query = new URLSearchParams(params as any).toString();
    const res = await apiFetch(`${BASE_URL}/documents?${query}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
  updateStatus: async (id: string, data: { status: string; comments?: string }) => {
    const res = await apiFetch(`${BASE_URL}/documents/${id}/status`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  }
};

// ----------------------------------------------------
// 13. Visa Client Specific APIs
// ----------------------------------------------------

const VISA_CLIENT_BASE_URL = `${BASE_URL}/client`;

export const visaClientApi = {
  auth: {
    login: async (gxvcId: string, password: string) => {
      return authApi.login({ gxId: gxvcId, password });
    },
    me: async () => {
      const res = await apiFetch(`${VISA_CLIENT_BASE_URL}/me`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getProfile: async () => {
      const res = await apiFetch(`${VISA_CLIENT_BASE_URL}/profile`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    uploadDocuments: async (data: FormData) => {
      const headers: Record<string, string> = getHeaders() as Record<string, string>;
      delete headers['Content-Type'];
      const res = await apiFetch(`${VISA_CLIENT_BASE_URL}/documents`, {
        method: 'POST',
        headers,
        body: data,
      });
      return handleResponse(res);
    },
    uploadChecklist: async (checklistId: string, data: FormData) => {
      const headers: Record<string, string> = getHeaders() as Record<string, string>;
      delete headers['Content-Type'];
      const res = await apiFetch(`${VISA_CLIENT_BASE_URL}/checklist/${checklistId}/upload`, {
        method: 'POST',
        headers,
        body: data,
      });
      return handleResponse(res);
    }
  },
  pipeline: {
    get: async () => {
      const res = await apiFetch(`${BASE_URL}/client/pipeline`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  documents: {
    getChecklist: async () => {
      const res = await apiFetch(`${BASE_URL}/client/checklist`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    upload: async (data: FormData) => {
      const headers: Record<string, string> = getHeaders() as Record<string, string>;
      delete headers['Content-Type'];
      const res = await apiFetch(`${BASE_URL}/client/documents`, {
        method: 'POST',
        headers,
        body: data,
      });
      return handleResponse(res);
    }
  }
};
const ALUMNI_MANAGER_BASE_URL = `${BASE_URL}/alumni-manager`;

export const alumniManagerApi = {
  auth: {
    login: async (data: Record<string, any>) => {
      return authApi.login(data as any);
    },
    me: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/me`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    logout: async () => {
      localStorage.removeItem('token');
      // Some backends might have a logout endpoint, but typically we just clear local storage
      // If there was an endpoint:
      // const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/logout`, { method: 'POST', headers: getHeaders() });
      // return handleResponse(res);
    }
  },
  dashboard: {
    getSummary: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/dashboard/summary`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getActivity: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/dashboard/activity`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  jobs: {
    getApplications: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/jobs/applications`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  registrations: {
    getPending: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/pending-alumni`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    approveAlumni: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/approve-alumni/${id}`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getAll: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/users`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getOne: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/registrations/${id}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    approve: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/registrations/${id}/approve`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    reject: async (id: string, reason: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/registrations/${id}/reject`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ reason }),
      });
      return handleResponse(res);
    }
  },
  users: {
    getAll: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/users`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    updateStatus: async (id: string, status: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/users/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ status }),
      });
      return handleResponse(res);
    }
  },
  studentRequests: {
    getAll: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/student-requests`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    assign: async (id: string, alumniId: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/student-requests/${id}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ alumniId }),
      });
      return handleResponse(res);
    },
    resolve: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/student-requests/${id}/resolve`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  services: {
    getRequests: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/services/requests`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getPending: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/services/pending`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getAll: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/services`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    approveAlumniService: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/services/${id}/approve-alumni-service`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    rejectAlumniService: async (id: string, reason: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/services/${id}/reject-alumni-service`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ reason }),
      });
      return handleResponse(res);
    },
    approveBooking: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/services/requests/${id}/approve`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    rejectBooking: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/services/requests/${id}/reject`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    updateCost: async (id: string, cost: number) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/services/requests/${id}/cost`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ cost }),
      });
      return handleResponse(res);
    }
  },
  pricing: {
    get: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/pricing`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    update: async (data: Record<string, any>) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/pricing`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  payments: {
    getAll: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/payments`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getSummary: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/payments/summary`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getPayoutRequests: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/payouts`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    transferFunds: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/payouts/${id}/transfer`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  community: {
    getActiveCounts: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/users/active-counts`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    createAnnouncement: async (data: Record<string, any>) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/community/announcement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    updateAnnouncement: async (id: string, data: Record<string, any>) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/community/announcement/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    },
    getPosts: async () => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/community/posts`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  reports: {
    export: async (type: string, format: string) => {
      const res = await apiFetch(`${ALUMNI_MANAGER_BASE_URL}/reports/export?type=${type}&format=${format}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res); // or handle blob
    }
  }
};

// ----------------------------------------------------
// 15. Alumni Student Portal Specific APIs
// ----------------------------------------------------

const ALUMNI_BASE_URL = `${BASE_URL}/alumni`;

export const alumniApi = {
  auth: {
    login: async (credentials: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials)
      });
      return handleResponse(res);
    },
    logout: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/logout`, {
        method: 'POST',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getMe: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/me`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    register: async (data: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return handleResponse(res);
    }
  },
  profile: {
    get: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/profile`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    update: async (data: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data)
      });
      return handleResponse(res);
    }
  },
  dashboard: {
    getSummary: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/dashboard/summary`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getAnnouncements: async () => {
      const res = await apiFetch(`${BASE_URL}/alumni/announcements`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getActivity: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/dashboard/activity`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  payments: {
    getAll: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/payments`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getSummary: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/payments/summary`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    updateBankDetails: async (data: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/bank-details`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data)
      });
      return handleResponse(res);
    }
  },
  services: {
    getAll: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/services`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getBookings: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/services/bookings`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    create: async (data: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/services`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data)
      });
      return handleResponse(res);
    },
    update: async (id: string, data: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/services/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data)
      });
      return handleResponse(res);
    },
    updateStatus: async (id: string, status: string) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/services/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ status })
      });
      return handleResponse(res);
    },
    requestVerification: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/services/${id}/request-verification`, {
        method: 'POST',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getPublic: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/services/public`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  communications: {
    getRequests: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/requests`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    acceptRequest: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/requests/${id}/accept`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    rejectRequest: async (id: string) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/requests/${id}/reject`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  chat: {
    getAllThreads: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/chats`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getMessages: async (serviceId: string, studentId?: string) => {
      const query = studentId ? `?studentId=${studentId}` : '';
      const res = await apiFetch(`${ALUMNI_BASE_URL}/chat/${serviceId}${query}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    sendMessage: async (serviceId: string, message: string, receiverId?: string) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/chat/${serviceId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ message, receiverId }),
      });
      return handleResponse(res);
    }
  },
  jobs: {
    getAll: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/jobs`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    post: async (data: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data)
      });
      return handleResponse(res);
    },
    getPerformance: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/jobs/performance`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getApplications: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/jobs/applications`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    updateApplicationStatus: async (id: string, status: string) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/jobs/applications/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ status })
      });
      return handleResponse(res);
    },
    chat: {
      getMessages: async (id: string) => {
        const res = await apiFetch(`${ALUMNI_BASE_URL}/jobs/applications/${id}/chat`, {
          method: 'GET',
          headers: getHeaders(),
        });
        return handleResponse(res);
      },
      sendMessage: async (id: string, message: string) => {
        const res = await apiFetch(`${ALUMNI_BASE_URL}/jobs/applications/${id}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getHeaders() },
          body: JSON.stringify({ message })
        });
        return handleResponse(res);
      }
    }
  },
  training: {
    requestLanguageSetup: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/training/language-request`, {
        method: 'POST',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    requestTechnicalSetup: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/training/technical-request`, {
        method: 'POST',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  career: {
    addInternship: async (data: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/internships`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data)
      });
      return handleResponse(res);
    },
    addProgress: async (data: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/career/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data)
      });
      return handleResponse(res);
    },
    getAnalytics: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/career/analytics`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  prTracker: {
    getStatus: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/pr-status`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    updateStatus: async (data: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/pr-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data)
      });
      return handleResponse(res);
    },
    getTimelines: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/pr-timelines`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  publicInsights: {
    getEmploymentStats: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/stats/employment`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getSalaryRangeStats: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/stats/salary-range`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  referrals: {
    getAll: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/referrals`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getSummary: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/referrals/summary`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    },
    getLink: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/referral-link`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  brandAmbassador: {
    apply: async (data: any) => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/brand-ambassador/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(data)
      });
      return handleResponse(res);
    },
    getStatus: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/brand-ambassador/status`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
  notifications: {
    getFeed: async () => {
      const res = await apiFetch(`${ALUMNI_BASE_URL}/media-feed`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return handleResponse(res);
    }
  },
};

// ----------------------------------------------------
// 16. Global Notification System (Unified for All Roles)
// ----------------------------------------------------

export const notificationApi = {
  getNotifications: async (params: { unread?: boolean; type?: string; priority?: string; page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams(params as any).toString();
    const res = await apiFetch(`${BASE_URL}/notifications?${query}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getUnreadCount: async () => {
    const res = await apiFetch(`${BASE_URL}/notifications/unread-count`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  markAsRead: async (id: string) => {
    const res = await apiFetch(`${BASE_URL}/notifications/${id}/read`, {
      method: 'PATCH',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  markAllAsRead: async () => {
    const res = await apiFetch(`${BASE_URL}/notifications/read-all`, {
      method: 'PATCH',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  deleteNotification: async (id: string) => {
    const res = await apiFetch(`${BASE_URL}/notifications/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  getPreferences: async () => {
    const res = await apiFetch(`${BASE_URL}/notifications/preferences`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  updatePreferences: async (data: { inApp?: boolean; email?: boolean; whatsapp?: boolean }) => {
    const res = await apiFetch(`${BASE_URL}/notifications/preferences`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  getWhatsAppLogs: async (params: { page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams(params as any).toString();
    const res = await apiFetch(`${BASE_URL}/notifications/admin/whatsapp-logs?${query}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  // ---- Web Push Subscription ----

  savePushSubscription: async (data: { endpoint: string; keys: { p256dh: string; auth: string } }) => {
    const res = await apiFetch(`${BASE_URL}/notifications/push-subscription`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  deletePushSubscription: async (endpoint: string) => {
    const res = await apiFetch(`${BASE_URL}/notifications/push-subscription`, {
      method: 'DELETE',
      headers: getHeaders(),
      body: JSON.stringify({ endpoint }),
    });
    return handleResponse(res);
  },

  getVapidPublicKey: async () => {
    const res = await apiFetch(`${BASE_URL}/notifications/vapid-public-key`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
};

// ----------------------------------------------------
// Agent Performance API
// ----------------------------------------------------

export const agentPerformanceApi = {
  /**
   * GET /api/admin/agents/performance
   * Returns all agents with:
   *  - studentsAdded   (students the agent created, not just assigned)
   *  - studentsEnrolled (students in 'Enrolled' stage linked to agent)
   *  - totalEarnings, pendingEarnings, paidEarnings (from CommissionLog)
   *  - tier / tierLabel (Starter, Growth, Pro, Elite)
   */
  getAll: async () => {
    const res = await apiFetch(`${BASE_URL}/admin/agents/performance`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
};

export const telecallerApi = {
  dashboard: {
    getSummary: async () => {
      const res = await apiFetch(`${BASE_URL}/telecaller-dashboard`, {
        method: 'GET',
        headers: getHeaders(),
      });

      // If the backend route isn't fully ready, prevent handleResponse from triggering a logout
      if (!res.ok) {
        console.warn("Telecaller API not ready or returned error, using mock data.");
        return {
          success: true,
          data: {
            totalLeads: 120,
            newLeads: 35,
            leadsYouHaveContacted: 48,
            pendingLeads: 37
          }
        };
      }
      return handleResponse(res);
    }
  }
};
