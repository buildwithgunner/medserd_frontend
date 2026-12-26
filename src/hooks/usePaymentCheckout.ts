import { useCallback, useEffect, useRef, useState } from 'react';

export type PaymentGateway = 'paystack' | 'flutterwave' | 'stripe';
export type PaymentStatus =
  | 'idle'
  | 'initializing'
  | 'pending'
  | 'processing'
  | 'verifying'
  | 'paid'
  | 'failed'
  | 'expired'
  | 'error';

export interface CheckoutResult {
  reference: string | null;
  paymentStatus: PaymentStatus;
  checkoutUrl: string | null;
  paidAt: string | null;
  error: string | null;
}

interface UsePaymentCheckoutOptions {
  apiBaseUrl: string; // e.g. 'https://api.medserd.com/api/v1'
  getToken: () => string | null;
  requestTimeoutMs?: number; // default 15000
  pollIntervalMs?: number;   // default 3000
  maxPollDurationMs?: number;// default 180000 (3 min)
  onPaid?: (result: CheckoutResult) => void;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `idem_${crypto.randomUUID()}`;
  }
  return `idem_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

function storageKeyForAttempt(bookingId: number | null, gateway: PaymentGateway): string {
  return `medserd_idem:${bookingId ?? 'none'}:${gateway}`;
}

function getOrCreateIdempotencyKey(bookingId: number | null, gateway: PaymentGateway): string {
  const key = storageKeyForAttempt(bookingId, gateway);
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const fresh = generateIdempotencyKey();
    sessionStorage.setItem(key, fresh);
    return fresh;
  } catch {
    return generateIdempotencyKey();
  }
}

function clearIdempotencyKey(bookingId: number | null, gateway: PaymentGateway): void {
  const key = storageKeyForAttempt(bookingId, gateway);
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Ignore storage restrictions
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export function usePaymentCheckout({
  apiBaseUrl,
  getToken,
  requestTimeoutMs = 15000,
  pollIntervalMs = 3000,
  maxPollDurationMs = 180000,
  onPaid,
}: UsePaymentCheckoutOptions) {
  const [state, setState] = useState<CheckoutResult>({
    reference: null,
    paymentStatus: 'idle',
    checkoutUrl: null,
    paidAt: null,
    error: null,
  });

  const activeAttemptRef = useRef<{ bookingId: number | null; gateway: PaymentGateway } | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const pollDeadlineRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const authHeaders = useCallback((): HeadersInit => {
    const token = getToken();
    return {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, [getToken]);

  const pollStatusOnce = useCallback(
    async (reference: string): Promise<'continue' | 'stop'> => {
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetchWithTimeout(
          `${apiBaseUrl}/payments/${encodeURIComponent(reference)}/status`,
          { method: 'GET', headers: authHeaders() },
          requestTimeoutMs,
          controller.signal
        );

        if (!res.ok) {
          return 'continue'; // Transient gateway/network issue; keep polling until deadline
        }

        const data = await res.json();
        const status = (data.payment_status as PaymentStatus) || 'pending';
        const paidAt = (data.paid_at as string | null) ?? null;

        if (status === 'paid') {
          const attempt = activeAttemptRef.current;
          if (attempt) clearIdempotencyKey(attempt.bookingId, attempt.gateway);

          const next: CheckoutResult = {
            reference,
            paymentStatus: 'paid',
            checkoutUrl: null,
            paidAt,
            error: null,
          };
          setState((prev) => ({ ...prev, ...next }));
          onPaidRef.current?.(next);
          return 'stop';
        }

        if (status === 'failed' || status === 'expired') {
          const attempt = activeAttemptRef.current;
          if (attempt) clearIdempotencyKey(attempt.bookingId, attempt.gateway);

          setState((prev) => ({
            ...prev,
            reference,
            paymentStatus: status,
            error: status === 'expired' ? 'Payment session expired.' : 'Payment failed.',
          }));
          return 'stop';
        }

        setState((prev) => ({ ...prev, reference, paymentStatus: status }));
        return 'continue';
      } catch {
        return 'continue';
      }
    },
    [apiBaseUrl, authHeaders, requestTimeoutMs]
  );

  const startPolling = useCallback(
    (reference: string) => {
      stopPolling();
      pollDeadlineRef.current = Date.now() + maxPollDurationMs;

      const tick = async () => {
        if (Date.now() > pollDeadlineRef.current) {
          setState((prev) =>
            prev.paymentStatus === 'paid'
              ? prev
              : {
                  ...prev,
                  error: 'Still waiting for gateway confirmation. You can retry status check.',
                }
          );
          return;
        }

        const outcome = await pollStatusOnce(reference);
        if (outcome === 'continue') {
          pollTimerRef.current = window.setTimeout(tick, pollIntervalMs);
        }
      };

      pollTimerRef.current = window.setTimeout(tick, pollIntervalMs);
    },
    [maxPollDurationMs, pollIntervalMs, pollStatusOnce, stopPolling]
  );

  const initializeCheckout = useCallback(
    async (bookingId: number | null, gateway: PaymentGateway = 'paystack') => {
      stopPolling();
      abortRef.current?.abort();

      const attempt = { bookingId, gateway };
      activeAttemptRef.current = attempt;
      const idempotencyKey = getOrCreateIdempotencyKey(bookingId, gateway);

      setState((prev) => ({
        ...prev,
        paymentStatus: 'initializing',
        error: null,
      }));

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetchWithTimeout(
          `${apiBaseUrl}/payment/initialize`,
          {
            method: 'POST',
            headers: {
              ...authHeaders(),
              'Idempotency-Key': idempotencyKey,
            },
            body: JSON.stringify({ booking_id: bookingId, gateway }),
          },
          requestTimeoutMs,
          controller.signal
        );

        const data = await res.json().catch(() => ({}));

        if (!res.ok && res.status !== 202) {
          const message = data.message || `Initialization failed (${res.status}).`;
          setState((prev) => ({ ...prev, paymentStatus: 'error', error: message }));
          return null;
        }

        const reference: string | null = data.reference ?? null;
        const checkoutUrl: string | null = data.checkout_url ?? null;
        const paymentStatus: PaymentStatus = data.payment_status ?? 'pending';

        const next: CheckoutResult = {
          reference,
          paymentStatus,
          checkoutUrl,
          paidAt: data.paid_at ?? null,
          error: null,
        };
        setState(next);

        if (paymentStatus === 'paid') {
          clearIdempotencyKey(bookingId, gateway);
          onPaidRef.current?.(next);
        } else if (reference) {
          startPolling(reference);
        }

        return next;
      } catch (err) {
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        const message = isAbort
          ? 'Request timed out on a slow connection. Retrying will reuse your idempotency key.'
          : 'Network error while initializing payment.';

        setState((prev) => ({ ...prev, paymentStatus: 'error', error: message }));
        return null;
      }
    },
    [apiBaseUrl, authHeaders, requestTimeoutMs, startPolling, stopPolling]
  );

  const verifyPaystackReference = useCallback(
    async (reference: string) => {
      setState((prev) => ({ ...prev, reference, paymentStatus: 'verifying', error: null }));

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetchWithTimeout(
          `${apiBaseUrl}/payments/paystack/verify`,
          {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ reference }),
          },
          requestTimeoutMs,
          controller.signal
        );

        const data = await res.json().catch(() => ({}));
        const status: PaymentStatus = data.payment_status ?? 'pending';

        if (status === 'paid') {
          stopPolling();
          const attempt = activeAttemptRef.current;
          if (attempt) clearIdempotencyKey(attempt.bookingId, attempt.gateway);

          const next: CheckoutResult = {
            reference,
            paymentStatus: 'paid',
            checkoutUrl: null,
            paidAt: data.paid_at ?? null,
            error: null,
          };
          setState(next);
          onPaidRef.current?.(next);
          return next;
        }

        setState((prev) => ({ ...prev, reference, paymentStatus: status }));
        startPolling(reference);
        return null;
      } catch {
        setState((prev) => ({
          ...prev,
          error: 'Verification timed out; polling payment status in background.',
        }));
        startPolling(reference);
        return null;
      }
    },
    [apiBaseUrl, authHeaders, requestTimeoutMs, startPolling, stopPolling]
  );

  const reset = useCallback(
    (bookingId: number | null = activeAttemptRef.current?.bookingId ?? null, gateway: PaymentGateway = activeAttemptRef.current?.gateway ?? 'paystack') => {
      stopPolling();
      abortRef.current?.abort();
      clearIdempotencyKey(bookingId, gateway);
      activeAttemptRef.current = null;
      setState({
        reference: null,
        paymentStatus: 'idle',
        checkoutUrl: null,
        paidAt: null,
        error: null,
      });
    },
    [stopPolling]
  );

  useEffect(() => {
    return () => {
      stopPolling();
      abortRef.current?.abort();
    };
  }, [stopPolling]);

  return {
    ...state,
    initializeCheckout,
    verifyPaystackReference,
    pollStatusOnce,
    stopPolling,
    reset,
  };
}