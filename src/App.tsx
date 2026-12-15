import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Landmark,
  Link2,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Smartphone,
  X,
  Zap,
} from 'lucide-react';
import type {
  BankAccountRecord,
  ChargeMethod,
  ConciliaStats,
  Invoice,
  PeyLedgerTx,
} from '../shared/types';
import { LegalModal } from './components/LegalModals';
import { ProjectStorySection } from './components/ProjectStorySection';
import { CompactMenu } from './components/CompactMenu';
import { RevealSection } from './components/RevealSection';
import { ReceiptModal } from './components/ReceiptModal';

const GITHUB_REPO_URL = 'https://github.com/KelpieAP/conciliaya';

function fmt(amount: number): string {
  return `$${amount.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function App() {
  const [tab, setTab] = useState<'invoices' | 'reconcile' | 'accounts'>('invoices');
  const [demoMode, setDemoMode] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast((c) => (c?.text === text ? null : c)), 4000);
  };
  const [peyMode, setPeyMode] = useState<'production' | 'sandbox'>('sandbox');
  const [stats, setStats] = useState<ConciliaStats | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccountRecord[]>([]);
  const [ledger, setLedger] = useState<PeyLedgerTx[]>([]);

  const [selectedId, setSelectedId] = useState<string>('inv_041');
  const [chargeMethod, setChargeMethod] = useState<ChargeMethod>('qr');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedBankId, setSelectedBankId] = useState('default_primary');
  const [showAdvancedBank, setShowAdvancedBank] = useState(false);
  const [showAmountEditor, setShowAmountEditor] = useState(false);
  const [changingMethod, setChangingMethod] = useState(false);

  const [loadingCharge, setLoadingCharge] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [syncingApi, setSyncingApi] = useState(false);
  const [apiLogs, setApiLogs] = useState<Array<{ ts: string; endpoint: string; status: number; ms: number }>>([]);

  const logApiCall = (endpoint: string, status: number, ms: number) => {
    const ts = new Date().toLocaleTimeString('es-MX', { hour12: false });
    setApiLogs((prev) => [{ ts, endpoint, status, ms }, ...prev].slice(0, 8));
  };

  const handleExportCsv = () => {
    const header = 'Folio,Cliente,Concepto,Total_MXN,Abonado_MXN,Pendiente_MXN,Estado,Referencia_pey,Comision_MXN';
    const rows = invoices.map((inv) =>
      [
        inv.folio,
        `"${String(inv.clientName || '').replace(/"/g, '""')}"`,
        `"${String(inv.concept || '').replace(/"/g, '""')}"`,
        inv.amountMxn.toFixed(2),
        inv.paidAmountMxn.toFixed(2),
        inv.remainingAmountMxn.toFixed(2),
        inv.status,
        inv.peyReferenceId || '-',
        '0.00',
      ].join(',')
    );
    const csv = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'conciliaya-conciliacion.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const [syncBanner, setSyncBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingAmount, setEditingAmount] = useState('');

  const [showNewModal, setShowNewModal] = useState(false);
  const [newClient, setNewClient] = useState('');
  const [newRfc, setNewRfc] = useState('');
  const [newConcept, setNewConcept] = useState('');
  const [newAmount, setNewAmount] = useState('1500');

  const [clabeAlias, setClabeAlias] = useState('Sucursal Condesa');
  const [clabeName, setClabeName] = useState('Despacho Digital MX');
  const [clabeNumber, setClabeNumber] = useState('');
  const [clabeEntity, setClabeEntity] = useState<'BUSINESS' | 'PERSON'>('BUSINESS');
  const [clabeLoading, setClabeLoading] = useState(false);

  const [legalModal, setLegalModal] = useState<'privacy' | 'howto' | 'code' | null>(null);
  const [showInvoicePrintModal, setShowInvoicePrintModal] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard');
      const data = await res.json();
      if (data.peyMode) setPeyMode(data.peyMode);
      if (data.stats) setStats(data.stats);
      if (Array.isArray(data.invoices)) setInvoices(data.invoices);
      if (Array.isArray(data.bankAccounts)) setBankAccounts(data.bankAccounts);
      if (Array.isArray(data.ledger)) setLedger(data.ledger);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeInvoice = invoices.find((i) => i.id === selectedId) || invoices[0] || null;

  useEffect(() => {
    if (!activeInvoice || activeInvoice.status === 'paid' || !activeInvoice.peyReferenceId) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/invoices/${activeInvoice.id}/check-status`, {
          method: 'POST',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (
          data.updated ||
          data.invoice?.status !== activeInvoice.status ||
          data.invoice?.paidAmountMxn !== activeInvoice.paidAmountMxn
        ) {
          await loadDashboard();
        }
      } catch {
        // ignore
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [activeInvoice, loadDashboard]);

  const handleSelectInvoice = (id: string) => {
    setSelectedId(id);
    setError(null);
    setChangingMethod(false);
    setShowAmountEditor(false);
  };

  const handleGenerateCharge = async () => {
    if (!activeInvoice) return;
    setError(null);
    setLoadingCharge(true);
    const t0 = performance.now();
    try {
      const res = await fetch(`/api/invoices/${activeInvoice.id}/charge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: chargeMethod,
          phoneNumber: chargeMethod === 'push' ? phoneNumber : undefined,
          demoMode,
          bankAccountId: selectedBankId,
        }),
      });
      const peyEndpoint =
        chargeMethod === 'payment_link'
          ? 'POST /payment-link/create'
          : chargeMethod === 'push'
            ? 'POST /codi/pn'
            : 'POST /codi/qr';
      logApiCall(peyEndpoint, res.status, Math.round(performance.now() - t0));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error generando cobro');
      setChangingMethod(false);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    } finally {
      setLoadingCharge(false);
    }
  };

  const handleUpdateAmount = async () => {
    if (!activeInvoice) return;
    const val = Number(editingAmount);
    if (!val || val <= 0) return;
    setError(null);
    try {
      const res = await fetch(`/api/invoices/${activeInvoice.id}/update-amount`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newAmountMxn: val }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo actualizar');
      setEditingAmount('');
      setShowAmountEditor(false);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error actualizando monto');
    }
  };

  const handleSimulatePay = async (partialHalf = false) => {
    if (!activeInvoice) return;
    setLoadingCharge(true);
    try {
      await fetch(`/api/invoices/${activeInvoice.id}/simulate-pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ partialHalf }),
      });
      setChangingMethod(false);
      await loadDashboard();
    } finally {
      setLoadingCharge(false);
    }
  };

  const handleSyncPeyLedger = async () => {
    setSyncingApi(true);
    setSyncBanner(null);
    const t0 = performance.now();
    try {
      const res = await fetch('/api/reconcile/sync', { method: 'POST' });
      logApiCall('GET /transaction/api-key', res.status, Math.round(performance.now() - t0));
      const data = await res.json();
      if (res.ok) {
        setSyncBanner(
          data.fetchedFromPey === 0
            ? 'Consultadas 0 transacciones en vivo en api.pey.mx (las pruebas rápidas locales ya están conciliadas en tu libro).'
            : `Consultadas ${data.fetchedFromPey} transacciones en pey · ${data.matchedCount} factura(s) conciliadas.`
        );
        await loadDashboard();
      }
    } finally {
      setSyncingApi(false);
    }
  };

  const handleCreateInvoice = async () => {
    if (!newClient.trim() || !newConcept.trim() || Number(newAmount) <= 0) return;
    const res = await fetch('/api/invoices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientName: newClient,
        clientRfc: newRfc || 'XAXX010101000',
        concept: newConcept,
        amountMxn: Number(newAmount),
      }),
    });
    const data = await res.json();
    if (res.ok && data.invoice) {
      setShowNewModal(false);
      setNewClient('');
      setNewRfc('');
      setNewConcept('');
      handleSelectInvoice(data.invoice.id);
      await loadDashboard();
    }
  };

  const handleRegisterClabe = async () => {
    setError(null);
    setClabeLoading(true);
    try {
      const res = await fetch('/api/bank-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alias: clabeAlias,
          name: clabeName,
          clabe: clabeNumber,
          entity: clabeEntity,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error registrando CLABE');
      setClabeNumber('');
      await loadDashboard();
      showToast('ok', `CLABE "${clabeAlias}" registrada en pey.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error registrando CLABE';
      setError(msg);
      showToast('err', msg);
    } finally {
      setClabeLoading(false);
    }
  };

  const handleRefreshClabe = async (id: string) => {
    await fetch(`/api/bank-accounts/${id}/refresh`, { method: 'POST' });
    await loadDashboard();
  };

  const handleResetDemo = async () => {
    setResetting(true);
    setError(null);
    setSyncBanner(null);
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        if (data.stats) setStats(data.stats);
        if (Array.isArray(data.invoices)) setInvoices(data.invoices);
        if (Array.isArray(data.bankAccounts)) setBankAccounts(data.bankAccounts);
        if (Array.isArray(data.ledger)) setLedger(data.ledger);
        showToast('ok', 'Facturas y libro de conciliación reiniciados.');
        setTab('invoices');
        setSelectedId('inv_041');
        setChangingMethod(false);
        setShowAmountEditor(false);
      }
    } catch {
      // ignore
    } finally {
      setResetting(false);
    }
  };

  const isWaitingForPayment =
    Boolean(activeInvoice?.peyReferenceId) &&
    activeInvoice?.status !== 'paid' &&
    !changingMethod;

  const paidPct = activeInvoice && activeInvoice.amountMxn > 0
    ? Math.min(100, Math.round((activeInvoice.paidAmountMxn / activeInvoice.amountMxn) * 100))
    : 0;

  return (
    <div className="min-h-screen bg-white text-[#0B1220]">
      {toast && (
        <div role="status" aria-live="polite" className="pointer-events-auto fixed bottom-5 right-5 z-[80] max-w-sm rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-xs font-semibold shadow-xl">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${toast.type === 'ok' ? 'bg-[#059669]' : 'bg-rose-600'}`} />
            <span>{toast.text}</span>
          </div>
        </div>
      )}
      {/* Swiss Hairline 3-Column Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center lg:grid-cols-[290px_1fr_auto]">
          <div className="flex items-center gap-2.5 border-[#E2E8F0] px-5 py-4 lg:border-r">
            <span className="text-lg font-extrabold tracking-tight">ConciliaYa</span>
            <span className="font-mono text-xs font-semibold text-[#059669]">B2B</span>
          </div>

          <nav className="hidden items-center gap-6 px-7 text-xs font-semibold text-slate-600 lg:flex">
            <button
              type="button"
              onClick={() => setTab('invoices')}
              className={`cursor-pointer border-b-2 py-4 transition ${
                tab === 'invoices' ? 'border-[#059669] text-[#0B1220]' : 'border-transparent hover:text-[#0B1220]'
              }`}
            >
              Facturas CFDI
            </button>
            <button
              type="button"
              onClick={() => setTab('reconcile')}
              className={`cursor-pointer border-b-2 py-4 transition ${
                tab === 'reconcile' ? 'border-[#059669] text-[#0B1220]' : 'border-transparent hover:text-[#0B1220]'
              }`}
            >
              Conciliación
            </button>
            <button
              type="button"
              onClick={() => setTab('accounts')}
              className={`cursor-pointer border-b-2 py-4 transition ${
                tab === 'accounts' ? 'border-[#059669] text-[#0B1220]' : 'border-transparent hover:text-[#0B1220]'
              }`}
            >
              Cuentas CLABE
            </button>
          </nav>

          <div className="px-5 py-3">
            <CompactMenu
              isDemoPesoMode={demoMode}
              onToggleDemoPeso={() => {
                setDemoMode((d) => {
                  const next = !d;
                  showToast('ok', next ? 'Modo Jurado ($0.01 MXN) activado.' : 'Modo Monto Real activado.');
                  return next;
                });
              }}
              peyMode={peyMode}
              videoUrl="https://youtu.be/ibOkPhcIChI"
              githubRepoUrl={GITHUB_REPO_URL}
              onExportCsv={handleExportCsv}
              onResetDemo={handleResetDemo}
              resetting={resetting}
              onOpenHowTo={() => setLegalModal('howto')}
              onOpenCode={() => setLegalModal('code')}
              onOpenPrivacy={() => setLegalModal('privacy')}
            />
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <div className="flex gap-2 border-t border-[#E2E8F0] px-5 py-2 lg:hidden">
          {(['invoices', 'reconcile', 'accounts'] as const).map((tKey) => (
            <button
              key={tKey}
              type="button"
              onClick={() => setTab(tKey)}
              className={`cursor-pointer rounded-md px-3 py-1 text-xs font-semibold ${
                tab === tKey ? 'bg-[#0B1220] text-white' : 'bg-[#F8FAFC] text-slate-600'
              }`}
            >
              {tKey === 'invoices' ? 'Facturas' : tKey === 'reconcile' ? 'Conciliación' : 'CLABE'}
            </button>
          ))}
        </div>
      </header>

      <main>
      {/* TAB 1: INVOICES — SWISS WORKSPACE SPLIT */}
      {tab === 'invoices' && (
        <section className="mx-auto grid max-w-7xl border-b border-[#E2E8F0] md:grid-cols-[290px_1fr]">
          {/* Left Invoice Rail */}
          <aside className="border-b border-[#E2E8F0] bg-[#F8FAFC] p-5 md:border-r md:border-b-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-1">
              <span className="font-mono text-[11px] font-semibold text-slate-500 uppercase">
                Cuentas por cobrar ({invoices.length})
              </span>
              <span className="font-mono text-[11px] font-bold text-amber-700">
                Pendiente: {fmt(invoices.reduce((acc, inv) => acc + inv.remainingAmountMxn, 0))}
              </span>
            </div>
            {stats && (
              <div className="mb-3 flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 font-mono text-[11px]">
                <span className="text-slate-600">Cobrado</span>
                <strong className="text-[#059669]">{fmt(stats.totalCollectedMxn)}</strong>
              </div>
            )}

            <div className="space-y-2.5">
              {invoices.map((inv) => {
                const selected = inv.id === activeInvoice?.id;
                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => handleSelectInvoice(inv.id)}
                    className={`w-full cursor-pointer rounded-lg border bg-white p-3.5 text-left transition ${
                      selected
                        ? 'border-[#059669] shadow-[inset_3px_0_0_#059669]'
                        : 'border-[#E2E8F0] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold">{inv.folio}</span>
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          inv.status === 'paid'
                            ? 'text-[#059669]'
                            : inv.status === 'partial'
                              ? 'text-amber-600'
                              : 'text-slate-500'
                        }`}
                      >
                        {inv.status === 'paid' ? 'Conciliada ✓' : inv.status === 'partial' ? 'Abono' : 'Pendiente'}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs font-semibold text-[#0B1220]">
                      {inv.clientName}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-500">
                      {fmt(inv.remainingAmountMxn)} MXN
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="mt-4 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#059669] py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" /> Nueva Factura CoDi®
            </button>
          </aside>

          {/* Right Realistic Printable B2B Invoice Sheet */}
          <div className="bg-[#F1F5F9] p-5 sm:p-10">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-editorial text-4xl text-[#0B1220] sm:text-5xl">
                  Facturas que se concilian solas.
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Pagos parciales o totales vía QR CoDi® y Push Banxico sin revisar estados de cuenta.
                </p>
              </div>
              <div className="stamp-verified rounded border-2 border-[#059669] px-3 py-1 font-mono text-[11px] font-extrabold tracking-wider text-[#059669]">
                VERIFICADO SPEI · CODI®
              </div>
            </div>

            {activeInvoice && (
              <div className="rounded-md border border-[#CBD5E1] bg-white p-6 shadow-md sm:p-9">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
                  <div>
                    <div className="font-mono text-xs text-slate-500">
                      FACTURA ELECTRÓNICA · FOLIO {activeInvoice.folio}
                    </div>
                    <h2 className="mt-1 text-xl font-bold">{activeInvoice.clientName}</h2>
                    <div className="mt-0.5 font-mono text-xs text-slate-500">
                      RFC: {activeInvoice.clientRfc} ·{' '}
                      {activeInvoice.status === 'paid' ? 'Estado: Liquidada' : `Vence: ${activeInvoice.dueDate}`}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">
                      {activeInvoice.status === 'paid' ? 'Total liquidado' : 'Saldo pendiente'}
                    </div>
                    <div className="font-mono text-3xl font-semibold text-[#0B1220]">
                      {fmt(activeInvoice.status === 'paid' ? activeInvoice.amountMxn : activeInvoice.remainingAmountMxn)}
                    </div>
                    {activeInvoice.status !== 'paid' && !isWaitingForPayment && (
                      <button
                        type="button"
                        onClick={() => setShowAmountEditor((s) => !s)}
                        className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#0B1220]"
                      >
                        <Pencil className="h-3 w-3" /> Editar monto
                      </button>
                    )}
                    {activeInvoice.status !== 'paid' && (
                      <button
                        type="button"
                        onClick={() => setShowInvoicePrintModal(true)}
                        className="mt-1 ml-3 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#059669] hover:underline"
                      >
                        <Printer className="h-3 w-3" /> Ver / Imprimir factura
                      </button>
                    )}
                  </div>
                </div>

                {showAmountEditor && activeInvoice.status !== 'paid' && (
                  <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <input
                      type="number"
                      value={editingAmount}
                      onChange={(e) => setEditingAmount(e.target.value)}
                      placeholder="Nuevo monto MXN"
                      className="flex-1 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleUpdateAmount}
                      className="cursor-pointer rounded-md bg-[#0B1220] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Guardar
                    </button>
                  </div>
                )}

                {/* Partial Payment Progress Bar */}
                <div className="my-5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Progreso de cobro ({paidPct}% liquidado)</span>
                    <span className="font-mono">
                      {fmt(activeInvoice.paidAmountMxn)} / {fmt(activeInvoice.amountMxn)} MXN
                    </span>
                  </div>
                  <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${paidPct > 0 ? 'progress-shimmer' : 'w-0 bg-transparent'}`}
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                </div>

                <div className="mb-5 border-b border-[#E2E8F0] pb-4 text-xs">
                  <div className="mb-1.5 font-bold text-slate-700">Concepto facturado</div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{activeInvoice.concept}</span>
                    <strong className="font-mono">{fmt(activeInvoice.amountMxn)} MXN</strong>
                  </div>
                </div>

                {/* Action Zone */}
                {activeInvoice.status === 'paid' ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-center">
                    <CheckCircle2 className="mx-auto h-9 w-9 text-[#059669]" />
                    <h3 className="mt-2 text-base font-bold">¡Factura conciliada automáticamente!</h3>
                    <p className="mt-1 text-xs text-slate-600">
                      {activeInvoice.paidVia === 'simulation'
                        ? 'Demo rápida verificada vía pey'
                        : activeInvoice.paidVia === 'polling'
                          ? 'Verificado en Banxico CoDi® vía pey'
                          : 'Recibido vía Webhook pey'}{' '}
                      · Comisión: <strong className="text-[#059669]">$0.00 MXN</strong>
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowInvoicePrintModal(true)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-4 py-2 text-xs font-bold text-[#059669]"
                      >
                        <Printer className="h-3.5 w-3.5" /> Ver / Imprimir factura
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('reconcile')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#0B1220] px-4 py-2 text-xs font-bold text-white"
                      >
                        Ver en Conciliación <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : isWaitingForPayment ? (
                  <div className="space-y-4 text-center">
                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => setChangingMethod(true)}
                        className="inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-600 hover:text-[#0B1220]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" /> Cambiar método
                      </button>
                      <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-bold text-[#059669]">
                        {activeInvoice.isDemo
                          ? `Total: ${fmt(activeInvoice.remainingAmountMxn)} · Demo $0.01`
                          : `Total: ${fmt(activeInvoice.remainingAmountMxn)}`}
                      </span>
                    </div>

                    {activeInvoice.qrDataUrl && (
                      <div>
                        <div className="inline-block rounded-xl border-2 border-[#0B1220] bg-white p-3">
                          <img src={activeInvoice.qrDataUrl} alt="QR CoDi ConciliaYa" className="h-48 w-48" />
                        </div>
                        <p className="mt-2 text-xs font-semibold">Escanea este QR desde tu app bancaria con CoDi®</p>
                      </div>
                    )}

                    {activeInvoice.activeMethod === 'push' && (
                      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                        <Smartphone className="mx-auto h-8 w-8 text-[#059669]" />
                        <p className="mt-2 text-xs font-bold">Push enviado al {activeInvoice.phoneMasked}</p>
                      </div>
                    )}

                    {activeInvoice.paymentLinkUrl && (
                      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                        <Link2 className="mx-auto h-8 w-8 text-[#059669]" />
                        <p className="mt-2 text-xs font-bold">Link de Pago Multi-Abono listo</p>
                        <a
                          href={activeInvoice.paymentLinkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#0B1220] px-4 py-2 text-xs font-bold text-white"
                        >
                          Abrir checkout pey <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    )}

                    <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#059669]">
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      Esperando confirmación vía webhook de pey...
                    </div>

                    <div className="flex flex-wrap justify-center gap-2 border-t border-[#E2E8F0] pt-3">
                      <button
                        type="button"
                        disabled={loadingCharge}
                        onClick={() => handleSimulatePay(false)}
                        className="cursor-pointer rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold hover:bg-[#F8FAFC]"
                      >
                        Simular pago 100%
                      </button>
                      {!demoMode && (
                        <button
                          type="button"
                          disabled={loadingCharge}
                          onClick={() => handleSimulatePay(true)}
                          className="cursor-pointer rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold hover:bg-[#F8FAFC]"
                        >
                          Simular abono 50%
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2.5">
                      {(
                        [
                          { id: 'qr', label: 'QR CoDi®', Icon: QrCode },
                          { id: 'push', label: 'Push celular', Icon: Smartphone },
                          { id: 'payment_link', label: 'Link abonos', Icon: Link2 },
                        ] as const
                      ).map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setChargeMethod(id)}
                          className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border p-3 text-xs font-bold transition ${
                            chargeMethod === id
                              ? 'border-[#0B1220] bg-[#0B1220] text-white'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:text-[#0B1220]'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          {label}
                        </button>
                      ))}
                    </div>

                    {chargeMethod === 'push' && (
                      <input
                        type="tel"
                        maxLength={10}
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="Celular CoDi® del cliente (10 dígitos)"
                        className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-xs"
                      />
                    )}

                    <div>
                      <button
                        type="button"
                        onClick={() => setShowAdvancedBank((v) => !v)}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#0B1220]"
                      >
                        <ChevronDown className={`h-3.5 w-3.5 transition ${showAdvancedBank ? 'rotate-180' : ''}`} />
                        Enrutar a CLABE específica (opcional)
                      </button>
                      {showAdvancedBank && (
                        <select
                          value={selectedBankId}
                          onChange={(e) => setSelectedBankId(e.target.value)}
                          className="mt-2 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs"
                        >
                          {bankAccounts.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.alias} ({b.clabeMasked}) · {b.codiStatus}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {error && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {error}
                      </div>
                    )}

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={loadingCharge}
                        onClick={handleGenerateCharge}
                        className="flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#059669] px-4 py-3 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <Zap className="h-4 w-4" />
                        {loadingCharge
                          ? 'Conectando con pey...'
                          : demoMode
                            ? 'Cobrar $0.01 MXN con CoDi®'
                            : `Cobrar ${fmt(activeInvoice.remainingAmountMxn)} MXN`}
                      </button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `Hola ${activeInvoice.clientName}, te comparto el cobro CoDi® ($0 comisión) de tu factura ${activeInvoice.folio} por ${fmt(activeInvoice.remainingAmountMxn)} MXN: ${activeInvoice.paymentLinkUrl || window.location.href}`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                      >
                        Cobrar por WhatsApp
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 2 & 3 */}
      {tab !== 'invoices' && (
        <section className="mx-auto max-w-7xl px-5 py-10 sm:px-10">
          {tab === 'reconcile' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6">
                <div>
                  <h2 className="text-lg font-bold">Conciliación directa con pey</h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Consulta cobros reales vía <code className="font-mono">GET /transaction/api-key</code>.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={syncingApi}
                  onClick={handleSyncPeyLedger}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0B1220] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${syncingApi ? 'animate-spin' : ''}`} />
                  {syncingApi ? 'Sincronizando...' : 'Sincronizar con pey'}
                </button>
              </div>
              {syncBanner && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
                  {syncBanner}
                </div>
              )}
              <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-slate-600">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Transacción pey</th>
                      <th className="px-5 py-3.5 font-semibold">Tipo</th>
                      <th className="px-5 py-3.5 font-semibold">Monto</th>
                      <th className="px-5 py-3.5 font-semibold">Factura conciliada</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {ledger.map((tx) => {
                      const matchedInv = tx.matchedInvoiceFolio
                        ? invoices.find((inv) => inv.folio === tx.matchedInvoiceFolio)
                        : null;
                      return (
                      <tr key={tx.id}>
                        <td className="px-5 py-3.5 font-mono font-semibold">{tx.id}</td>
                        <td className="px-5 py-3.5 font-mono text-slate-500">{tx.payableType}</td>
                        <td className="px-5 py-3.5 font-mono font-bold text-[#059669]">
                          <span>{fmt(matchedInv && tx.amount === 0.01 ? matchedInv.amountMxn : tx.amount)} MXN</span>
                          {tx.amount === 0.01 && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                              Demo $0.01
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          {tx.matchedInvoiceFolio ? (
                            <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-bold text-[#059669]">
                              {tx.matchedInvoiceFolio} ✓
                            </span>
                          ) : (
                            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] text-slate-500">Sin asignar</span>
                          )}
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 lg:col-span-5">
                <div className="flex items-center gap-2">
                  <Landmark className="h-5 w-5 text-[#059669]" />
                  <h2 className="text-base font-bold">Agregar cuenta CLABE</h2>
                </div>
                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <label htmlFor="clabe-alias" className="mb-1 block font-semibold text-slate-600">
                      Alias de sucursal
                    </label>
                    <input
                      id="clabe-alias"
                      type="text"
                      value={clabeAlias}
                      onChange={(e) => setClabeAlias(e.target.value)}
                      placeholder="Alias"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5"
                    />
                  </div>
                  <div>
                    <label htmlFor="clabe-name" className="mb-1 block font-semibold text-slate-600">
                      Razón social
                    </label>
                    <input
                      id="clabe-name"
                      type="text"
                      value={clabeName}
                      onChange={(e) => setClabeName(e.target.value)}
                      placeholder="Razón social"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between">
                      <label className="font-semibold text-slate-600">CLABE (18 dígitos)</label>
                      <button
                        type="button"
                        onClick={() => setClabeNumber('012180015826225713')}
                        className="cursor-pointer font-bold text-[#059669] hover:underline"
                      >
                        CLABE de prueba
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={18}
                      value={clabeNumber}
                      onChange={(e) => setClabeNumber(e.target.value.replace(/\D/g, '').slice(0, 18))}
                      placeholder="012180015826225713"
                      className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 font-mono"
                    />
                  </div>
                  <select
                    value={clabeEntity}
                    onChange={(e) => setClabeEntity(e.target.value as 'BUSINESS' | 'PERSON')}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5"
                  >
                    <option value="BUSINESS">Persona Moral (BUSINESS)</option>
                    <option value="PERSON">Persona Física (PERSON)</option>
                  </select>
                  <button
                    type="button"
                    disabled={clabeLoading}
                    onClick={handleRegisterClabe}
                    className="w-full cursor-pointer rounded-lg bg-[#0B1220] py-3 font-bold text-white disabled:opacity-60"
                  >
                    {clabeLoading ? 'Registrando...' : 'Registrar CLABE en pey'}
                  </button>
                </div>
              </div>
              <div className="space-y-3 lg:col-span-7">
                {bankAccounts.map((acct) => (
                  <div key={acct.id} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">{acct.alias}</span>
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#059669]">
                          {acct.codiStatus === 'ACTIVE' ? 'CoDi® activo' : `CoDi® ${acct.codiStatus}`}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-xs text-slate-500">
                        {acct.name} · {acct.clabeMasked}
                      </p>
                    </div>
                    {acct.id !== 'default_primary' && (
                      <button
                        type="button"
                        onClick={() => handleRefreshClabe(acct.id)}
                        className="cursor-pointer rounded-md border border-[#CBD5E1] px-3 py-1.5 text-xs font-semibold"
                      >
                        Actualizar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 5-Endpoint API Technical Strip */}
      <section className="border-b border-[#E2E8F0] bg-white py-12">
        <div className="mx-auto max-w-7xl px-5 sm:px-10">
          <RevealSection>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="font-mono text-[11px] font-semibold text-[#059669] uppercase">
                  Explorador técnico
                </span>
                <h2 className="font-editorial text-3xl text-[#0B1220]">
                  5 endpoints de la API de pey en acción
                </h2>
              </div>
              <span className="font-mono text-xs text-slate-500">
                {apiLogs.length} {apiLogs.length === 1 ? 'llamada reciente' : 'llamadas recientes'} · HMAC-SHA256
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                ['POST /codi/qr', 'Genera QR CoDi® exacto'],
                ['POST /codi/pn', 'Notificación a celular'],
                ['POST /payment-link/create', 'Link multi-abono pey'],
                ['GET /transaction/api-key', 'Póliza de conciliación'],
                ['POST /bank-account', 'Alta de CLABE receptora'],
              ].map(([ep, desc]) => (
                <div key={ep} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div className="font-mono text-[11px] font-bold text-[#059669]">{ep}</div>
                  <div className="mt-1 text-xs text-slate-600">{desc}</div>
                </div>
              ))}
            </div>

            {apiLogs.length > 0 && (
              <div className="mt-4 space-y-1.5 font-mono text-[11px]">
                {apiLogs.map((l, i) => (
                  <div key={i} className="flex justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5">
                    <span className="font-bold">{l.endpoint}</span>
                    <span className={l.status < 400 ? 'text-[#059669]' : 'text-rose-600'}>
                      HTTP {l.status} · {l.ms} ms · {l.ts}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </RevealSection>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-12 sm:px-10">
        <RevealSection delayMs={120}>
          <ProjectStorySection
            githubRepoUrl={GITHUB_REPO_URL}
            onOpenCodeModal={() => setLegalModal('code')}
          />
        </RevealSection>
      </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-7">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 text-xs text-slate-500 sm:px-10">
          <div className="space-y-1">
            <p className="font-medium text-[#0B1220]">
              Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
              <strong>Kelpie Alcalá</strong>.
            </p>
            <p className="text-[11px]">
              <strong>ConciliaYa</strong> integra pagos CoDi® mediante el API de pey. No es un
              producto oficial de pey ni de Banco de México. Facturas y datos precargados son
              ficticios para demostración.
            </p>
          </div>
          <div className="flex items-center gap-4 font-semibold text-[#0B1220]">
            <button type="button" onClick={() => setLegalModal('privacy')} className="cursor-pointer hover:underline">
              Aviso de Privacidad
            </button>
            <button type="button" onClick={() => setLegalModal('howto')} className="cursor-pointer hover:underline">
              Cómo funciona
            </button>
          </div>
        </div>
      </footer>

      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1220]/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Nueva factura</h3>
              <button type="button" onClick={() => setShowNewModal(false)} className="cursor-pointer rounded p-1 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <input type="text" value={newClient} onChange={(e) => setNewClient(e.target.value)} placeholder="Cliente o razón social" className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5" />
              <input type="text" value={newRfc} onChange={(e) => setNewRfc(e.target.value)} placeholder="RFC (ej. XAXX010101000)" className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 font-mono uppercase" />
              <input type="text" value={newConcept} onChange={(e) => setNewConcept(e.target.value)} placeholder="Concepto o servicio" className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5" />
              <input type="number" value={newAmount} onChange={(e) => setNewAmount(e.target.value)} placeholder="Monto total MXN" className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 font-mono" />
              <button type="button" onClick={handleCreateInvoice} className="w-full cursor-pointer rounded-lg bg-[#059669] py-3 font-bold text-white">
                Crear factura y cobrar
              </button>
            </div>
          </div>
        </div>
      )}

      {legalModal && (
        <LegalModal mode={legalModal} githubRepoUrl={GITHUB_REPO_URL} onClose={() => setLegalModal(null)} />
      )}

      {showInvoicePrintModal && activeInvoice && (
        <ReceiptModal
          onClose={() => setShowInvoicePrintModal(false)}
          accentColor={activeInvoice.status === 'paid' ? '#059669' : '#B45309'}
          badgeTone={activeInvoice.status === 'paid' ? 'emerald' : 'amber'}
          badgeText={
            activeInvoice.status === 'paid'
              ? 'VERIFICADO SPEI · CODI® CONCILIADO'
              : activeInvoice.status === 'partial'
                ? `ABONO PARCIAL (${paidPct}%) · CODI®`
                : 'FACTURA PENDIENTE DE COBRO'
          }
          title={activeInvoice.clientName}
          subtitle={`RFC ${activeInvoice.clientRfc} · ${
            activeInvoice.status === 'paid' ? 'Liquidada' : `Vence ${activeInvoice.dueDate}`
          }`}
          folio={`${activeInvoice.folio}${activeInvoice.peyReferenceId ? ` · Ref ${activeInvoice.peyReferenceId}` : ''}`}
          rows={[
            { label: 'Total facturado', value: `${fmt(activeInvoice.amountMxn)} MXN`, bold: true },
            { label: 'Abonado vía CoDi®', value: `${fmt(activeInvoice.paidAmountMxn)} MXN` },
            { label: 'Saldo pendiente', value: `${fmt(activeInvoice.remainingAmountMxn)} MXN` },
            { label: 'Comisión bancaria', value: '$0.00 MXN' },
          ]}
          items={[{ label: activeInvoice.concept, amount: `${fmt(activeInvoice.amountMxn)} MXN` }]}
          totalLabel={activeInvoice.status === 'paid' ? 'Total liquidado con CoDi®' : 'Saldo pendiente'}
          totalValue={
            activeInvoice.status === 'paid'
              ? `${fmt(activeInvoice.amountMxn)} MXN`
              : `${fmt(activeInvoice.remainingAmountMxn)} MXN`
          }
          demoNote={
            activeInvoice.status === 'paid' && demoMode
              ? 'Modo Demo Jurado: cobro real verificado vía Banxico CoDi® por $0.01 MXN'
              : undefined
          }
          qrDataUrl={activeInvoice.status === 'paid' ? undefined : activeInvoice.qrDataUrl}
          qrCaption={
            activeInvoice.status !== 'paid' && activeInvoice.qrDataUrl
              ? 'Escanea para liquidar con CoDi®'
              : undefined
          }
        />
      )}
    </div>
  );
}
