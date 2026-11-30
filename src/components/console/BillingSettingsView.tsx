import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Info,
  Key,
  Lock,
  Plus,
  Receipt,
  Shield,
  Trash2,
  Webhook,
  Zap,
} from 'lucide-react';
import type {
  Agent,
  ApiKeyRecord,
  BillingTransaction,
  CreditPackId,
  ExecutionLog,
  UserSession,
  WebhookConfig,
  WorkspaceId,
  WorkspaceSettings,
} from '../../types/agentcloud';
import {
  billingService,
  type CheckoutCompletionResult,
  type CreateOrderPayload,
  type RazorpayServerStatus,
} from '../../services/billingService';
import { appConfig } from '../../services/config';
import {
  calculateMarketplacePayout,
  CREDIT_PACK_CATALOG,
  PLAN_CATALOG,
} from '../../utils/agentLogic';

interface BillingSettingsViewProps {
  workspaceId: WorkspaceId;
  session: UserSession;
  agents: Agent[];
  logs: ExecutionLog[];
  apiKeys: ApiKeyRecord[];
  webhooks: WebhookConfig[];
  billingTransactions: BillingTransaction[];
  settings: WorkspaceSettings;
  onChangePlan: (plan: 'developer' | 'pro' | 'enterprise') => Promise<void>;
  onBillingCheckoutComplete: (result: CheckoutCompletionResult) => void;
  onCreateApiKey: (
    name: string,
    scope: 'full-access' | 'runtime-only' | 'read-only'
  ) => Promise<{ record: ApiKeyRecord; plaintextKey: string }>;
  onRevokeApiKey: (id: string) => Promise<void>;
  onAddWebhook: (url: string, events: string[]) => Promise<void>;
  onToggleWebhook: (id: string) => Promise<void>;
  onSaveWorkspaceSettings: (patch: { region: string; concurrencyLimit: number }) => Promise<void>;
}

export function BillingSettingsView({
  workspaceId,
  session,
  agents,
  logs,
  apiKeys,
  webhooks,
  billingTransactions,
  settings,
  onChangePlan,
  onBillingCheckoutComplete,
  onCreateApiKey,
  onRevokeApiKey,
  onAddWebhook,
  onToggleWebhook,
  onSaveWorkspaceSettings,
}: BillingSettingsViewProps) {
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyScope, setNewKeyScope] = useState<'full-access' | 'runtime-only' | 'read-only'>(
    'runtime-only'
  );
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [creatingKey, setCreatingKey] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);

  const [newWebhookUrl, setNewWebhookUrl] = useState('');
  const [addingWebhook, setAddingWebhook] = useState(false);
  const [webhookError, setWebhookError] = useState<string | null>(null);

  const [regionPin, setRegionPin] = useState(settings.region);
  const [concurrencyLimit, setConcurrencyLimit] = useState(settings.concurrencyLimit);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  // Razorpay Checkout & Billing state
  const [rzpStatus, setRzpStatus] = useState<RazorpayServerStatus>({
    serverOrderApiConfigured: false,
    webhookSecretConfigured: false,
    clientKeyIdConfigured: appConfig.isRazorpayConfigured,
  });
  const [selectedCheckoutItem, setSelectedCheckoutItem] = useState<CreateOrderPayload>({
    type: 'credit_topup',
    creditPackId: 'pack_250k',
  });
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [latestReceipt, setLatestReceipt] = useState<BillingTransaction | null>(null);

  useEffect(() => {
    setRegionPin(settings.region);
    setConcurrencyLimit(settings.concurrencyLimit);
  }, [settings.region, settings.concurrencyLimit]);

  useEffect(() => {
    billingService.fetchServerBillingStatus().then(setRzpStatus).catch(() => {});
  }, []);

  const computeSpend = logs.reduce((acc, l) => acc + l.costUsd, 0);
  const payout = calculateMarketplacePayout(agents);
  const remainingCredits = Math.max(0, settings.computeCreditsLimit - settings.computeCreditsUsed);
  const envDiagnostics = appConfig.getEnvDiagnostics();

  const publicAgents = agents.filter((a) => a.visibility === 'Public');

  const selectedLabel =
    selectedCheckoutItem.type === 'plan_upgrade'
      ? `${PLAN_CATALOG[selectedCheckoutItem.planTarget ?? 'pro'].label} Plan ($${
          PLAN_CATALOG[selectedCheckoutItem.planTarget ?? 'pro'].priceUsd
        } / ₹${PLAN_CATALOG[selectedCheckoutItem.planTarget ?? 'pro'].priceInr.toLocaleString()})`
      : `${CREDIT_PACK_CATALOG[selectedCheckoutItem.creditPackId ?? 'pack_250k'].label} ($${
          CREDIT_PACK_CATALOG[selectedCheckoutItem.creditPackId ?? 'pack_250k'].amountUsd
        } / ₹${CREDIT_PACK_CATALOG[
          selectedCheckoutItem.creditPackId ?? 'pack_250k'
        ].amountInr.toLocaleString()})`;

  const handleLiveRazorpayCheckout = async () => {
    setCheckoutBusy(true);
    setCheckoutError(null);
    try {
      const result = await billingService.executeLiveRazorpayCheckout({
        payload: selectedCheckoutItem,
        customerName: session.name || 'Workspace Owner',
        customerEmail: session.email || 'billing@klyra.cloud',
      });
      onBillingCheckoutComplete(result);
      setLatestReceipt(result.transaction);
    } catch (err: unknown) {
      setCheckoutError(
        err instanceof Error ? err.message : 'Unable to complete Razorpay checkout.'
      );
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleGenerateKey = async (e: FormEvent) => {
    e.preventDefault();
    setKeyError(null);
    setCreatingKey(true);
    try {
      const { plaintextKey } = await onCreateApiKey(
        newKeyName.trim() || 'Workspace API Key',
        newKeyScope
      );
      setRevealedSecret(plaintextKey);
      setNewKeyName('');
    } catch (err: unknown) {
      setKeyError(err instanceof Error ? err.message : 'Failed to create API key.');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevoke = async (id: string) => {
    setRevokingId(id);
    setKeyError(null);
    try {
      await onRevokeApiKey(id);
    } catch (err: unknown) {
      setKeyError(err instanceof Error ? err.message : 'Failed to revoke API key.');
    } finally {
      setRevokingId(null);
    }
  };

  const handleCopy = (id: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKeyId(id);
    window.setTimeout(() => setCopiedKeyId(null), 1600);
  };

  const handleCreateWebhook = async (e: FormEvent) => {
    e.preventDefault();
    setWebhookError(null);
    const trimmed = newWebhookUrl.trim();
    if (!trimmed.startsWith('http')) {
      setWebhookError('Enter a valid public https:// or http:// endpoint URL.');
      return;
    }

    setAddingWebhook(true);
    try {
      await onAddWebhook(trimmed, ['execution.completed', 'execution.failed']);
      setNewWebhookUrl('');
    } catch (err: unknown) {
      setWebhookError(err instanceof Error ? err.message : 'Failed to register webhook.');
    } finally {
      setAddingWebhook(false);
    }
  };

  const handleToggle = async (id: string) => {
    setWebhookError(null);
    try {
      await onToggleWebhook(id);
    } catch (err: unknown) {
      setWebhookError(err instanceof Error ? err.message : 'Failed to toggle webhook.');
    }
  };

  const handleSavePolicy = async () => {
    setSavingSettings(true);
    setSettingsError(null);
    try {
      await onSaveWorkspaceSettings({
        region: regionPin,
        concurrencyLimit: Math.max(1, Math.min(10000, Number(concurrencyLimit) || 120)),
      });
      setSettingsSaved(true);
      window.setTimeout(() => setSettingsSaved(false), 1800);
    } catch (err: unknown) {
      setSettingsError(err instanceof Error ? err.message : 'Failed to save workspace policy.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePlanSwitch = async (planId: 'developer' | 'pro' | 'enterprise') => {
    if (planId === 'developer') {
      setSettingsError(null);
      try {
        await onChangePlan('developer');
      } catch (err: unknown) {
        setSettingsError(err instanceof Error ? err.message : 'Failed to switch plan.');
      }
      return;
    }
    setSelectedCheckoutItem({ type: 'plan_upgrade', planTarget: planId });
    setCheckoutError(null);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Billing, Monetization & Credentials
          </h1>
          <p className="text-sm text-[#9298A8] mt-1">
            Manage Razorpay checkout upgrades, compute credit balances, public agent payouts, and
            scoped API keys for <code className="text-white">{workspaceId}</code>.
          </p>
        </div>
        <div className="text-xs font-mono text-[#9298A8] flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-[#34D399]" />
          <span>HMAC-SHA256 Verified Billing Ledger</span>
        </div>
      </div>

      {/* 4-Metric Enterprise Ledger Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-5">
          <div className="text-xs text-[#9298A8] mb-2">Metered Compute Spend</div>
          <div className="font-mono text-2xl font-semibold text-white tabular-nums">
            ${computeSpend.toFixed(4)}
          </div>
          <div className="text-[11px] font-mono text-[#9298A8] mt-1">
            {logs.length} settled execution runs
          </div>
        </div>

        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-5">
          <div className="text-xs text-[#9298A8] mb-2">Gross Agent Volume</div>
          <div className="font-mono text-2xl font-semibold text-white tabular-nums">
            ${payout.grossRevenueUsd.toFixed(2)}
          </div>
          <div className="text-[11px] font-mono text-[#9298A8] mt-1">
            {payout.publicAgentCount} public marketplace agents
          </div>
        </div>

        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-5">
          <div className="text-xs text-[#9298A8] mb-2">Creator Net Payout (85%)</div>
          <div className="font-mono text-2xl font-semibold text-[#34D399] tabular-nums">
            ${payout.netCreatorPayoutUsd.toFixed(2)}
          </div>
          <div className="text-[11px] font-mono text-[#9298A8] mt-1">
            Platform fee: ${payout.platformFeeUsd.toFixed(2)} (15%)
          </div>
        </div>

        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-5">
          <div className="text-xs text-[#9298A8] mb-2">Available Compute Credits</div>
          <div className="font-mono text-2xl font-semibold text-[#FBBF24] tabular-nums">
            {remainingCredits.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono text-[#9298A8] mt-1">
            Plan: {PLAN_CATALOG[settings.selectedPlan].label} ({settings.computeCreditsLimit.toLocaleString()} cap)
          </div>
        </div>
      </div>

      {/* Plans + Razorpay Checkout Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Workspace Plan & Credit Top-Up Selector */}
        <div className="xl:col-span-7 space-y-6">
          <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Workspace Plan Tiers
                </h2>
                <p className="text-xs text-[#9298A8] mt-0.5">
                  Select a paid tier to queue a Razorpay upgrade order.
                </p>
              </div>
              <span className="text-xs font-mono text-[#34D399]">
                Active: {PLAN_CATALOG[settings.selectedPlan].label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(Object.values(PLAN_CATALOG) as Array<(typeof PLAN_CATALOG)[keyof typeof PLAN_CATALOG]>).map(
                (plan) => {
                  const isActive = settings.selectedPlan === plan.id;
                  const isQueued =
                    selectedCheckoutItem.type === 'plan_upgrade' &&
                    selectedCheckoutItem.planTarget === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => handlePlanSwitch(plan.id)}
                      className={`p-4 rounded-[12px] border text-left transition-colors cursor-pointer ${
                        isQueued
                          ? 'bg-[#161926] border-[#EC4899]'
                          : isActive
                          ? 'bg-[#0C1216] border-[#34D399]/50'
                          : 'bg-[#08090D] border-[#1C1F2A] hover:border-[#2C3144]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-white">{plan.label}</span>
                        {isActive && (
                          <span className="text-[10px] font-mono text-[#34D399]">Current</span>
                        )}
                      </div>
                      <div className="font-mono text-base font-semibold text-white tabular-nums">
                        ${plan.priceUsd}
                        {plan.priceInr > 0 && (
                          <span className="text-xs text-[#9298A8] font-normal">
                            {' '}
                            / ₹{plan.priceInr.toLocaleString()}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#9298A8] mt-1.5 leading-snug">
                        {plan.summary}
                      </div>
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#FBBF24]" />
                  On-Demand Compute Credit Top-Ups
                </h2>
                <p className="text-xs text-[#9298A8] mt-0.5">
                  Instant non-expiring burst credits settled via Razorpay Checkout.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                Object.values(CREDIT_PACK_CATALOG) as Array<
                  (typeof CREDIT_PACK_CATALOG)[keyof typeof CREDIT_PACK_CATALOG]
                >
              ).map((pack) => {
                const isSelected =
                  selectedCheckoutItem.type === 'credit_topup' &&
                  selectedCheckoutItem.creditPackId === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => {
                      setSelectedCheckoutItem({
                        type: 'credit_topup',
                        creditPackId: pack.id as CreditPackId,
                      });
                      setCheckoutError(null);
                    }}
                    className={`p-4 rounded-[12px] border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#161926] border-[#8B5CF6]'
                        : 'bg-[#08090D] border-[#1C1F2A] hover:border-[#2C3144]'
                    }`}
                  >
                    <div className="font-mono text-xs font-semibold text-[#EC4899] mb-1">
                      {pack.label}
                    </div>
                    <div className="font-mono text-base font-semibold text-white tabular-nums">
                      ${pack.amountUsd}{' '}
                      <span className="text-xs text-[#9298A8] font-normal">
                        / ₹{pack.amountInr.toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#9298A8] mt-1.5">{pack.note}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Razorpay Checkout Card & Verification Architecture */}
        <div className="xl:col-span-5 bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#1C1F2A]">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#8B5CF6]" />
              <h2 className="font-display text-base font-semibold text-white">Razorpay Checkout</h2>
            </div>
            <span
              className={`text-[11px] font-mono ${
                rzpStatus.clientKeyIdConfigured && rzpStatus.serverOrderApiConfigured
                  ? 'text-[#34D399]'
                  : 'text-[#FBBF24]'
              }`}
            >
              {rzpStatus.clientKeyIdConfigured && rzpStatus.serverOrderApiConfigured
                ? 'Live Keys Ready'
                : 'Configuration Required'}
            </span>
          </div>

          <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[12px] p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#9298A8]">Selected Checkout Item</span>
              <span className="font-mono text-white text-right">{selectedLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#9298A8]">Client Public Key (VITE_RAZORPAY_KEY_ID)</span>
              <span
                className={`font-mono ${
                  rzpStatus.clientKeyIdConfigured ? 'text-[#34D399]' : 'text-[#FBBF24]'
                }`}
              >
                {rzpStatus.clientKeyIdConfigured ? 'Configured' : 'Missing'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#9298A8]">Server Order & HMAC Verify</span>
              <span
                className={`font-mono ${
                  rzpStatus.serverOrderApiConfigured ? 'text-[#34D399]' : 'text-[#FBBF24]'
                }`}
              >
                {rzpStatus.serverOrderApiConfigured ? 'Configured' : 'Secret Unset'}
              </span>
            </div>
          </div>

          <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[12px] p-3.5 text-[11px] text-[#9298A8] space-y-1.5 leading-relaxed">
            <div className="font-mono text-white flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#34D399]" />
              Server-Side Payment Verification Flow
            </div>
            <p>
              Orders are created server-side via <code className="text-white">/api/billing/razorpay/order</code>{' '}
              using <code className="text-white">RAZORPAY_KEY_SECRET</code> (never shipped to browser
              code). Payment capture requires HMAC-SHA256 verification on{' '}
              <code className="text-white">/api/billing/razorpay/verify</code> and async{' '}
              <code className="text-white">X-Razorpay-Signature</code> webhook checks.
            </p>
          </div>

          {checkoutError && (
            <div className="bg-[#08090D] border border-[#F87171]/40 rounded-[10px] p-3.5 flex items-start gap-2.5 text-xs text-[#F87171]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{checkoutError}</span>
            </div>
          )}

          {latestReceipt && (
            <div className="bg-[#08090D] border border-[#34D399]/50 rounded-[10px] p-3.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#34D399] font-mono">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Payment Receipt Verified
                </span>
                <span>Razorpay Live</span>
              </div>
              <div className="text-white font-medium">{latestReceipt.description}</div>
              <div className="font-mono text-[11px] text-[#9298A8] break-all">
                Order {latestReceipt.razorpayOrderId} · Payment {latestReceipt.razorpayPaymentId} ·
                +{latestReceipt.creditsAdded.toLocaleString()} credits
              </div>
            </div>
          )}

          {(!rzpStatus.clientKeyIdConfigured || !rzpStatus.serverOrderApiConfigured) && (
            <div className="bg-[#08090D] border border-[#FBBF24]/30 rounded-[10px] p-3 text-[11px] text-[#FBBF24] leading-relaxed">
              Live upgrades require <code className="text-white">VITE_RAZORPAY_KEY_ID</code>,{' '}
              <code className="text-white">RAZORPAY_KEY_ID</code>, and{' '}
              <code className="text-white">RAZORPAY_KEY_SECRET</code> to be configured in your
              environment. Free Developer tier remains active.
            </div>
          )}

          <button
            type="button"
            disabled={
              checkoutBusy ||
              !rzpStatus.clientKeyIdConfigured ||
              !rzpStatus.serverOrderApiConfigured
            }
            onClick={handleLiveRazorpayCheckout}
            className="w-full py-2.5 px-4 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-[9px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5" />
            {checkoutBusy ? 'Opening Razorpay...' : 'Pay with Razorpay'}
          </button>
        </div>
      </div>

      {/* Receipts Ledger + Pay-Per-Execution Earnings */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1C1F2A] flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#FBBF24]" />
              Payment Receipts & Credit Ledger
            </h2>
            <span className="text-xs font-mono text-[#9298A8] tabular-nums">
              {billingTransactions.length} transactions
            </span>
          </div>
          {billingTransactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#9298A8]">
              No plan upgrades or credit top-up receipts yet. Complete a Razorpay checkout above to
              record a verified receipt.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1C1F2A] text-[11px] font-mono text-[#9298A8]">
                    <th className="py-2.5 px-4 font-medium">Order / Payment</th>
                    <th className="py-2.5 px-3 font-medium">Item</th>
                    <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                    <th className="py-2.5 px-3 font-medium">Mode</th>
                    <th className="py-2.5 px-4 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C1F2A] text-xs">
                  {billingTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#141722]/70">
                      <td className="py-3 px-4 font-mono">
                        <div className="text-[#EC4899]">{tx.razorpayOrderId}</div>
                        <div className="text-[11px] text-[#9298A8]">
                          {tx.razorpayPaymentId || tx.id}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-white font-medium">{tx.description}</div>
                        <div className="text-[11px] font-mono text-[#9298A8]">
                          +{tx.creditsAdded.toLocaleString()} credits
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-white tabular-nums">
                        ₹{tx.amountInr.toLocaleString()}{' '}
                        <span className="text-[#9298A8]">(${tx.amountUsd})</span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[#9298A8]">Razorpay Live</td>
                      <td className="py-3 px-4 text-right font-mono">
                        <span
                          className={
                            tx.status === 'verified'
                              ? 'text-[#34D399]'
                              : tx.status === 'failed'
                              ? 'text-[#F87171]'
                              : 'text-[#FBBF24]'
                          }
                        >
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="xl:col-span-5 bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1C1F2A] flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Pay-Per-Execution Earnings
            </h2>
            <span className="text-xs font-mono text-[#34D399]">85% Split</span>
          </div>
          {publicAgents.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#9298A8]">
              Publish an agent with <code className="text-white">Public</code> visibility in Deploy
              Studio to track per-call creator revenue here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1C1F2A] text-[11px] font-mono text-[#9298A8]">
                    <th className="py-2.5 px-4 font-medium">Public Agent</th>
                    <th className="py-2.5 px-3 font-medium text-right">Calls</th>
                    <th className="py-2.5 px-3 font-medium text-right">Rate</th>
                    <th className="py-2.5 px-4 font-medium text-right">Creator Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C1F2A] text-xs">
                  {publicAgents.map((agent) => {
                    const net = agent.executions24h * agent.executionPriceUsd * 0.85;
                    return (
                      <tr key={agent.id} className="hover:bg-[#141722]/70">
                        <td className="py-3 px-4">
                          <div className="text-white font-medium">{agent.name}</div>
                          <div className="font-mono text-[11px] text-[#EC4899]">{agent.id}</div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-white tabular-nums">
                          {agent.executions24h.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-[#9298A8] tabular-nums">
                          ${agent.executionPriceUsd.toFixed(3)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-[#34D399] tabular-nums">
                          ${net.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* API Keys & Webhooks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
              <Key className="w-4 h-4 text-[#EC4899]" />
              Secret API Keys
            </h2>
            <span className="text-xs font-mono text-[#9298A8]">Bearer klyra_live_...</span>
          </div>

          <form onSubmit={handleGenerateKey} className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Key label (e.g. Production Gateway)"
              aria-label="New API key name"
              className="flex-1 min-w-[160px] px-3 py-2 text-xs bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[8px] text-white"
            />
            <select
              aria-label="New API key scope"
              value={newKeyScope}
              onChange={(e) =>
                setNewKeyScope(e.target.value as 'full-access' | 'runtime-only' | 'read-only')
              }
              className="px-3 py-2 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] rounded-[8px] text-white"
            >
              <option value="runtime-only">runtime-only</option>
              <option value="full-access">full-access</option>
              <option value="read-only">read-only</option>
            </select>
            <button
              type="submit"
              disabled={creatingKey}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-60 text-white rounded-[8px] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {creatingKey ? 'Generating...' : 'Generate Key'}
            </button>
          </form>

          {keyError && (
            <div className="bg-[#08090D] border border-[#F87171]/40 rounded-[8px] px-3 py-2 text-xs text-[#F87171]">
              {keyError}
            </div>
          )}

          {revealedSecret && (
            <div className="bg-[#08090D] border border-[#34D399]/50 rounded-[10px] p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-[#34D399] mb-0.5">
                  New Secret Key Created (copy now — stored hashed)
                </div>
                <code className="text-xs font-mono text-white break-all">{revealedSecret}</code>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('revealed', revealedSecret)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono bg-[#141722] text-white rounded-[6px] shrink-0 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {copiedKeyId === 'revealed' ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          <div className="divide-y divide-[#1C1F2A] border border-[#1C1F2A] rounded-[12px] bg-[#08090D]">
            {apiKeys.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#9298A8]">
                No API keys issued in this workspace yet. Generate a scoped key above.
              </div>
            ) : (
              apiKeys.map((k) => (
                <div
                  key={k.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-white flex items-center gap-2">
                      <span>{k.name}</span>
                      <span
                        className={`font-mono text-[11px] ${
                          k.status === 'Active' ? 'text-[#34D399]' : 'text-[#F87171]'
                        }`}
                      >
                        {k.status}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[#9298A8] mt-0.5">
                      {k.maskedKey} · {k.scope} · Created {k.createdAt}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(k.id, k.maskedKey)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono bg-[#141722] text-[#9298A8] hover:text-white rounded-[6px] cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedKeyId === k.id ? 'Copied' : 'Copy'}
                    </button>
                    {k.status === 'Active' && (
                      <button
                        type="button"
                        disabled={revokingId === k.id}
                        onClick={() => handleRevoke(k.id)}
                        aria-label={`Revoke ${k.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono text-[#F87171] hover:bg-[#1C1418] disabled:opacity-40 rounded-[6px] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        {revokingId === k.id ? 'Revoking...' : 'Revoke'}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
              <Webhook className="w-4 h-4 text-[#8B5CF6]" />
              Outbound Webhooks
            </h2>

            <form onSubmit={handleCreateWebhook} className="flex gap-2.5">
              <input
                type="url"
                value={newWebhookUrl}
                onChange={(e) => setNewWebhookUrl(e.target.value)}
                placeholder="https://api.yourservice.dev/webhooks/klyra"
                aria-label="Webhook destination URL"
                className="flex-1 px-3 py-2 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[8px] text-white"
              />
              <button
                type="submit"
                disabled={addingWebhook}
                className="px-3.5 py-2 text-xs font-medium bg-[#141722] hover:bg-[#1B1F30] disabled:opacity-60 text-white border border-[#272C3D] rounded-[8px] cursor-pointer"
              >
                {addingWebhook ? 'Adding...' : 'Add Endpoint'}
              </button>
            </form>

            {webhookError && (
              <div className="bg-[#08090D] border border-[#F87171]/40 rounded-[8px] px-3 py-2 text-xs text-[#F87171]">
                {webhookError}
              </div>
            )}

            <div className="space-y-2.5">
              {webhooks.length === 0 ? (
                <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-5 text-center text-xs text-[#9298A8]">
                  No outbound webhook endpoints configured. Add a public HTTPS receiver above.
                </div>
              ) : (
                webhooks.map((wh) => (
                  <div
                    key={wh.id}
                    className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-white truncate">{wh.url}</div>
                      <div className="font-mono text-[11px] text-[#9298A8] mt-0.5">
                        {wh.events.join(', ')} · {wh.deliveryRate}% delivery
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle(wh.id)}
                      className={`px-2.5 py-1 text-[11px] font-mono rounded-[6px] border cursor-pointer shrink-0 ${
                        wh.active
                          ? 'bg-[#34D399]/10 border-[#34D399]/30 text-[#34D399]'
                          : 'bg-[#141722] border-[#1C1F2A] text-[#9298A8]'
                      }`}
                    >
                      {wh.active ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#34D399]" />
              Workspace Settings
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ws-region" className="block text-xs text-[#9298A8] mb-1.5">
                  Primary Execution Region
                </label>
                <select
                  id="ws-region"
                  value={regionPin}
                  onChange={(e) => setRegionPin(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] rounded-[8px] text-white"
                >
                  <option value="us-east-1">us-east-1 (N. Virginia)</option>
                  <option value="eu-west-1">eu-west-1 (Dublin)</option>
                  <option value="us-west-2">us-west-2 (Oregon)</option>
                </select>
              </div>

              <div>
                <label htmlFor="ws-concurrency" className="block text-xs text-[#9298A8] mb-1.5">
                  Concurrency Ceiling (req/min)
                </label>
                <input
                  id="ws-concurrency"
                  type="number"
                  min={1}
                  max={10000}
                  value={concurrencyLimit}
                  onChange={(e) => setConcurrencyLimit(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] rounded-[8px] text-white"
                />
              </div>
            </div>

            {settingsError && (
              <div className="bg-[#08090D] border border-[#F87171]/40 rounded-[8px] px-3 py-2 text-xs text-[#F87171]">
                {settingsError}
              </div>
            )}

            <button
              type="button"
              disabled={savingSettings}
              onClick={handleSavePolicy}
              className="w-full py-2 px-4 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-60 text-white rounded-[8px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {settingsSaved ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Configuration Saved
                </>
              ) : savingSettings ? (
                'Saving Policy...'
              ) : (
                'Save Workspace Policy'
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Environment Variable Diagnostics */}
      <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
            <Info className="w-4 h-4 text-[#FBBF24]" />
            Environment & Integration Configuration
          </h2>
          <span className="text-xs font-mono text-[#9298A8]">
            Private secrets (GEMINI_API_KEY, RAZORPAY_KEY_SECRET) remain server-only
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {envDiagnostics.map((entry) => (
            <div
              key={entry.key}
              className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3.5 text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-white truncate">{entry.key}</span>
                <span
                  className={`font-mono text-[11px] shrink-0 ${
                    entry.severity === 'ok'
                      ? 'text-[#34D399]'
                      : entry.severity === 'warn'
                      ? 'text-[#FBBF24]'
                      : 'text-[#EC4899]'
                  }`}
                >
                  {entry.configured ? 'Set' : entry.severity === 'warn' ? 'Optional / Unset' : 'Fallback'}
                </span>
              </div>
              <div className="font-mono text-[11px] text-[#A78BFA] truncate">
                {entry.effectiveValue}
              </div>
              <p className="text-[11px] text-[#9298A8] leading-snug">{entry.message}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
