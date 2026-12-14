import { useEffect } from 'react';
import { Code2, ExternalLink, X } from 'lucide-react';

interface LegalModalProps {
  mode: 'privacy' | 'howto' | 'code';
  githubRepoUrl?: string;
  onClose: () => void;
}

export function LegalModal({ mode, githubRepoUrl, onClose }: LegalModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[90] flex items-center justify-center bg-[#14211D]/50 p-4 backdrop-blur-xs">
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E7E5E0] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="sticky top-0 float-right cursor-pointer rounded-full border border-[#E7E5E0] bg-[#FAF9F6] p-1.5 text-[#14211D] hover:bg-[#F2EFE9]"
        >
          <X className="h-4 w-4" />
        </button>

        {mode === 'privacy' ? (
          <div className="space-y-3 text-xs leading-relaxed text-[#57534E]">
            <h3 className="text-2xl font-bold text-[#14211D]">
              Aviso de Privacidad · ConciliaYa
            </h3>
            <p>
              De conformidad con la Ley Federal de Protección de Datos Personales en Posesión de
              los Particulares (LFPDPPP), <strong>ConciliaYa</strong> informa que los datos de
              facturación mostrados (razón social, RFC, folio, monto y número celular opcional para
              CoDi® Push) se utilizan únicamente para generar órdenes de cobro y conciliar pagos
              dentro del prototipo.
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
            <p>
              <strong>Sin custodia de fondos:</strong> los cobros se liquidan directamente de cuenta a cuenta vía <strong>Banxico CoDi® / SPEI</strong> mediante la API de <strong>pey</strong> ($0.00 comisión bancaria), conforme a los lineamientos de interoperabilidad CoDi® y cumplimiento LFPDPPP.
            </p>
            <p>
              <strong>Analítica anónima de usabilidad:</strong> utilizamos Microsoft Clarity con enmascaramiento estricto de campos únicamente para analizar navegación y mejorar la experiencia de la demostración; nunca se capturan números telefónicos, RFC, CLABE ni datos bancarios.
            </p>
          </div>
        ) : mode === 'code' ? (
          <div className="space-y-4 text-xs leading-relaxed text-[#57534E]">
            <div className="flex items-center gap-2 text-[#14211D]">
              <Code2 className="h-4 w-4 text-[#059669]" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Arquitectura técnica · ConciliaYa
              </span>
            </div>
            <h3 className="text-2xl font-bold text-[#14211D]">
              Cómo está construido ConciliaYa
            </h3>
            <div className="space-y-2.5">
              <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-3.5">
                <p className="font-bold text-[#14211D]">1. Cobranza multimétodo con pey</p>
                <p className="mt-1">
                  Integra <code className="font-mono">POST /codi/qr</code>,{' '}
                  <code className="font-mono">POST /codi/pn</code> y{' '}
                  <code className="font-mono">POST /payment-link/create</code> (abonos parciales y{' '}
                  <code className="font-mono">/payment-link/update</code>).
                </p>
              </div>
              <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-3.5">
                <p className="font-bold text-[#14211D]">2. Conciliación automática + Webhooks</p>
                <p className="mt-1">
                  Verifica firmas <code className="font-mono">standardwebhooks</code> y sincroniza
                  el historial real desde <code className="font-mono">GET /transaction/api-key</code>.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-3.5">
                <p className="font-bold text-[#14211D]">3. Cuentas CLABE programáticas</p>
                <p className="mt-1">
                  Registra cuentas receptoras con <code className="font-mono">POST /bank-account</code>{' '}
                  y consulta su estatus <code className="font-mono">codiStatus</code> en vivo.
                </p>
              </div>
            </div>
            {githubRepoUrl && (
              <a
                href={githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#14211D] py-3 text-xs font-bold text-emerald-300 hover:bg-[#1F332D]"
              >
                Abrir repositorio en GitHub
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        ) : (
          <div className="space-y-4 text-xs leading-relaxed text-[#57534E]">
            <h3 className="text-2xl font-bold text-[#14211D]">
              ¿Cómo funciona ConciliaYa?
            </h3>
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-3.5">
                <p className="font-bold text-[#14211D]">1. Elige una factura pendiente</p>
                <p className="mt-1">
                  Haz clic en cualquier factura de la lista izquierda o crea una nueva con el botón{' '}
                  <strong>+ Nueva</strong>.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-3.5">
                <p className="font-bold text-[#14211D]">2. Cobra con CoDi® ($0.01 en Demo)</p>
                <p className="mt-1">
                  Genera su QR CoDi®, envía un Push a 10 dígitos o crea un Link multi-abono. Puedes
                  pagar el centavo con tu banco o usar <strong>Simular pago rápido</strong>.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-3.5">
                <p className="font-bold text-[#14211D]">3. Se concilia sola al instante</p>
                <p className="mt-1">
                  La factura cambia a <strong>Conciliada ✓</strong> y aparece automáticamente en la
                  pestaña <strong>Conciliación</strong>.
                </p>
              </div>
            </div>
          </div>
        )}
        <div className="mt-5 flex justify-end border-t border-black/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
