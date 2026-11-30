import type {
  BillingTransaction,
  CreditPackId,
  WorkspaceSettings,
} from '../types/agentcloud';
import { authService } from './authService';
import { appConfig } from './config';

/**
 * Razorpay Billing Service (Client Layer)
 *
 * Security boundary:
 * - Only the public `VITE_RAZORPAY_KEY_ID` is read on the client to initialize Razorpay Checkout.js.
 * - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` stay strictly on the Express backend (`server.ts`).
 * - Order amounts are always computed server-side in `/api/billing/razorpay/order`.
 * - Payment completion is never trusted from the client until `/api/billing/razorpay/verify` verifies the
 *   `HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)` signature (and/or async webhook).
 */

export interface RazorpayServerStatus {
  serverOrderApiConfigured: boolean;
  webhookSecretConfigured: boolean;
  clientKeyIdConfigured: boolean;
}

export interface CreateOrderPayload {
  type: 'plan_upgrade' | 'credit_topup';
  planTarget?: 'pro' | 'enterprise';
  creditPackId?: CreditPackId;
}

export interface RazorpayOrderResponse {
  orderId: string;
  amountPaise: number;
  currency: 'INR';
  keyId: string;
  description: string;
  transaction: BillingTransaction;
}

export interface CheckoutCompletionResult {
  transaction: BillingTransaction;
  settings?: WorkspaceSettings;
}

interface RazorpayHandlerPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

async function billingApiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${appConfig.apiBaseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authService.getAuthHeaders(),
      ...((init.headers as Record<string, string>) || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error || `Billing request failed with HTTP ${res.status}`
    );
  }
  return data as T;
}

function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a browser environment.'));
  }
  if (window.Razorpay) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () =>
        reject(new Error('Failed to load Razorpay Checkout.js'))
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Razorpay Checkout.js'));
    document.head.appendChild(script);
  });
}

export const billingService = {
  async fetchServerBillingStatus(): Promise<RazorpayServerStatus> {
    try {
      const res = await fetch(`${appConfig.apiBaseUrl}/api/billing/status`);
      const data = await res.json().catch(() => ({}));
      return {
        serverOrderApiConfigured: Boolean((data as { razorpayConfigured?: boolean }).razorpayConfigured),
        webhookSecretConfigured: Boolean((data as { webhookConfigured?: boolean }).webhookConfigured),
        clientKeyIdConfigured: appConfig.isRazorpayConfigured,
      };
    } catch {
      return {
        serverOrderApiConfigured: false,
        webhookSecretConfigured: false,
        clientKeyIdConfigured: appConfig.isRazorpayConfigured,
      };
    }
  },

  /**
   * Executes a live Razorpay order + Checkout.js + server HMAC-SHA256 verification flow.
   * Rejects clearly when `VITE_RAZORPAY_KEY_ID` or server Razorpay secrets are missing.
   */
  async executeLiveRazorpayCheckout(params: {
    payload: CreateOrderPayload;
    customerName: string;
    customerEmail: string;
  }): Promise<CheckoutCompletionResult> {
    if (!appConfig.isRazorpayConfigured) {
      throw new Error(
        'VITE_RAZORPAY_KEY_ID is not set in client environment variables. Configure VITE_RAZORPAY_KEY_ID plus server RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
      );
    }

    const order = await billingApiRequest<RazorpayOrderResponse>('/api/billing/razorpay/order', {
      method: 'POST',
      body: JSON.stringify(params.payload),
    });

    await loadRazorpayCheckoutScript();
    if (!window.Razorpay) {
      throw new Error('Razorpay Checkout SDK did not initialize.');
    }

    const paymentResponse = await new Promise<RazorpayHandlerPayload>((resolve, reject) => {
      const rzp = new window.Razorpay!({
        key: order.keyId || appConfig.razorpayKeyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'Klyra',
        description: order.description,
        order_id: order.orderId,
        prefill: {
          name: params.customerName,
          email: params.customerEmail,
        },
        theme: {
          color: '#8B5CF6',
        },
        handler: (response: RazorpayHandlerPayload) => resolve(response),
        modal: {
          ondismiss: () => reject(new Error('Razorpay checkout modal dismissed before payment.')),
        },
      });
      rzp.on('payment.failed', (failure) => {
        reject(new Error(failure?.error?.description || 'Razorpay payment authorization failed.'));
      });
      rzp.open();
    });

    return billingApiRequest<CheckoutCompletionResult>('/api/billing/razorpay/verify', {
      method: 'POST',
      body: JSON.stringify({
        transactionId: order.transaction.id,
        razorpayOrderId: paymentResponse.razorpay_order_id,
        razorpayPaymentId: paymentResponse.razorpay_payment_id,
        razorpaySignature: paymentResponse.razorpay_signature,
      }),
    });
  },
};
