import { Code2, ExternalLink, X } from 'lucide-react';

interface LegalModalProps {
  mode: 'privacy' | 'howto' | 'code';
  githubRepoUrl?: string;
  onClose: () => void;
}

export function LegalModal({ mode, githubRepoUrl, onClose }: LegalModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="sticky top-0 float-right cursor-pointer rounded-full border border-slate-200 bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200"
        >
          <X className="h-4 w-4" />
        </button>

        {mode === 'privacy' ? (
          <div className="space-y-3 text-xs leading-relaxed text-slate-600">
            <h3 className="text-2xl font-bold text-slate-900">
              Aviso de Privacidad · ConciliaYa
            </h3>
            <p>
              De conformidad con la Ley Federal de Protección de Datos Personales en Posesión de
              los Particulares (LFPDPPP), <strong>ConciliaYa</strong> informa que los datos de
              facturación mostrados (razón social, RFC, folio, monto y número celular opcional para
              CoDi® Push) se utilizan exclusivamente para generar órdenes de cobro y conciliar
              pagos dentro del prototipo.
            </p>
            <p>
              Los pagos se procesan mediante el API de <strong>pey</strong> y la red{' '}
              <strong>CoDi®</strong> de Banco de México. ConciliaYa no almacena contraseñas
              bancarias ni números completos de tarjeta.
            </p>
            <p>
              Las facturas, RFCs y cuentas precargadas son ficticios para fines de demostración en el
              Hackatón México 2026.
            </p>
          </div>
        ) : mode === 'code' ? (
          <div className="space-y-4 text-xs leading-relaxed text-slate-600">
            <div className="flex items-center gap-2 text-slate-900">
              <Code2 className="h-4 w-4 text-indigo-600" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Arquitectura técnica · ConciliaYa
              </span>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">
              Cómo está construido ConciliaYa
            </h3>
            <div className="space-y-2.5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">1. Cobranza multimétodo con pey</p>
                <p className="mt-1">
                  Integra <code className="font-mono">POST /codi/qr</code>,{' '}
                  <code className="font-mono">POST /codi/pn</code> y{' '}
                  <code className="font-mono">POST /payment-link/create</code> (con abonos parciales
                  y <code className="font-mono">/payment-link/update</code>).
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">2. Conciliación automática + Webhooks</p>
                <p className="mt-1">
                  Verifica firmas <code className="font-mono">standardwebhooks</code> para los 4
                  eventos de pey y sincroniza el historial real desde{' '}
                  <code className="font-mono">GET /transaction/api-key</code>.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">3. Enrutamiento CLABE programático</p>
                <p className="mt-1">
                  Registra cuentas receptoras con <code className="font-mono">POST /bank-account</code>{' '}
                  y consulta su estatus <code className="font-mono">codiStatus</code> en tiempo real.
                </p>
              </div>
            </div>
            {githubRepoUrl && (
              <a
                href={githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-950 py-3 text-xs font-bold text-emerald-300 hover:bg-indigo-900"
              >
                Abrir repositorio en GitHub
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        ) : (
          <div className="space-y-4 text-xs leading-relaxed text-slate-600">
            <h3 className="text-2xl font-bold text-slate-900">
              ¿Cómo funciona ConciliaYa?
            </h3>
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">1. Selecciona o crea una factura</p>
                <p className="mt-1">
                  Elige una factura pendiente o crea una nueva; opcionalmente ajusta el total o
                  elige una cuenta CLABE receptora activa.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">2. Cobra con QR CoDi®, Push o Link multi-abono</p>
                <p className="mt-1">
                  Activa <strong>Demo $0.01 MXN</strong> para pagar desde tu app bancaria en
                  producción sin comisiones, o genera un Link que acepta abonos parciales.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">3. Se concilia sola al instante</p>
                <p className="mt-1">
                  El webhook de pey (o el botón <strong>Sincronizar con pey</strong> en
                  Conciliación API) cruza la transacción y liquida la factura automáticamente.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
