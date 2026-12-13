# ConciliaYa

Portal de **facturación y conciliación automática** con **CoDi® QR**, **CoDi® Push**, **Links de Pago multi-abono**, **consulta de transacciones** y **registro programático de cuentas CLABE** vía **pey** a **$0.00 de comisión**.

- **Demo en vivo:** https://conciliaya.onrender.com
- **Video Demo (YouTube):** https://youtu.be/1ot1HKwLwSQ

> **Por qué nace:** Freelancers, despachos y PyMEs pierden horas conciliando transferencias a mano con capturas de pantalla o pierden hasta 3.6% en comisiones de tarjeta. ConciliaYa vincula cada factura con cobros reales en `api.pey.mx` y la marca liquidada o parcialmente abonada al instante.

## Flujo de arquitectura

```mermaid
sequenceDiagram
    participant C as Cliente
    participant F as ConciliaYa (Facturación + Backend)
    participant P as pey API (QR / Push / Payment Link / Bank Account / Transactions)

    F->>P: POST /codi/qr, /codi/pn o /payment-link/create (isMultiplePayments: true)
    P-->>F: QR CoDi®, Push o Checkout Link
    C->>P: Paga saldo total o abono ($0 comisión CoDi®)
    P->>F: Webhook firmado (codi.* / payment_link.status_updated)
    F->>P: GET /transaction/api-key (Conciliación directa)
    F-->>F: Cruza folio y marca factura Conciliada ✓
```

## Capacidades del API de `pey` integradas

- **CoDi® QR y Push (`POST /codi/qr`, `POST /codi/pn`):** Cobro directo de banco a banco a **$0.00 comisión**, con **Modo Demo \$0.01 MXN**.
- **Links de Pago Multi-Abono (`POST /payment-link/create`, `/payment-link/update`, `GET /payment-link/{id}`):** Soporta abonos parciales (`PARTIAL` → `PAID`) y ajuste dinámico del saldo pendiente.
- **Conciliación directa (`GET /transaction/api-key`):** Sincroniza el libro de transacciones reales de la llave API y cruza folios automáticamente.
- **Cuentas CLABE (`POST /bank-account`, `GET /bank-account/{id}`):** Registro programático de cuentas receptoras y enrutamiento por `bankAccountId`.

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons.
- **Backend:** Node.js, Express 5, `qrcode`, `standardwebhooks`, integración completa con `https://api.pey.mx`.
