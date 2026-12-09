const API_BASE =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE ||
  "https://api.medserd.com/api/v1";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...options.headers,
    },
    method: options.method || "POST",
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const firstFieldError = data.errors
      ? Object.values(data.errors).flat()[0]
      : null;
    throw new Error(firstFieldError || data.message || "Request failed.");
  }
  return data;
}

export const authApi = {
  register: (payload) => request("/auth/register", { body: payload }),
  verifyEmailOtp: (payload) => request("/auth/email/verify-otp", { body: payload }),
  resendVerificationOtp: (email) =>
    request("/auth/email/resend-otp", { body: { email } }),
  login: (payload) => request("/auth/login", { body: payload }),
  forgotPassword: (email) =>
    request("/auth/forgot-password", { body: { email } }),
  resetPassword: (payload) => request("/auth/reset-password", { body: payload }),
  getSocialRedirectUrl: (provider = "google") =>
    `${API_BASE}/auth/${provider}/redirect`,
};