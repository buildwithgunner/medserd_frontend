import { useEffect, useState } from "react";
import { authApi } from "../services/authApi";

export default function OtpVerificationScreen({ email, onVerified, onBack }) {
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState(`We sent a 6-digit code to ${email}.`);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleVerify(e) {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!/^\d{6}$/.test(code.trim())) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setLoading(true);
    try {
      const data = await authApi.verifyEmailOtp({
        email,
        code: code.trim(),
      });
      onVerified(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || resending) return;
    setError("");
    setInfo("");
    setResending(true);
    try {
      const data = await authApi.resendVerificationOtp(email);
      setInfo(data.message || "A new verification code has been sent.");
      setCooldown(60);
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="max-w-md w-full mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
      <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
        Verify your email
      </h2>
      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
        Enter the 6-digit code sent to <span className="font-medium">{email}</span>.
      </p>

      {info && (
        <div className="mt-4 rounded-lg bg-emerald-50 text-emerald-800 px-3.5 py-2.5 text-sm">
          {info}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-lg bg-red-50 text-red-700 px-3.5 py-2.5 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleVerify} className="mt-4 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            6-Digit OTP Code
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="123456"
            className="w-full tracking-[0.35em] text-center text-lg font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-medium py-2.5 transition"
        >
          {loading ? "Verifying..." : "Verify & Continue"}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between text-sm">
        <button
          type="button"
          onClick={onBack}
          className="text-slate-600 dark:text-slate-400 hover:underline"
        >
          Back to sign up
        </button>

        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="font-medium text-orange-600 disabled:text-slate-400 hover:underline"
        >
          {cooldown > 0
            ? `Resend in ${cooldown}s`
            : resending
            ? "Sending..."
            : "Resend code"}
        </button>
      </div>
    </div>
  );
}