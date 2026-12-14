# ConciliaYa

Portal B2B de **facturación CFDI y conciliación automática** con **CoDi® QR**, **CoDi® Push**, **Links de Pago multi-abono**, **consulta de transacciones** y **registro programático de cuentas CLABE** vía **pey** a **$0.00 de comisión**.

- **Demo en vivo:** https://conciliaya.onrender.com
- **Video Demo (YouTube):** https://youtu.be/1ot1HKwLwSQ

> **Por qué nace:** Freelancers, despachos y PyMEs pierden horas conciliando transferencias a mano con capturas de pantalla o pierden hasta 4.06% en comisiones de terminal. ConciliaYa vincula cada factura con cobros reales en `api.pey.mx` y la marca liquidada o parcialmente abonada al instante, separando claramente **Pendiente por cobrar** vs. **Cobrado**.

## Para el Jurado (Verificación en 30 segundos)

1. Entra a **[conciliaya.onrender.com](https://conciliaya.onrender.com)** y selecciona cualquier factura pendiente (`FAC-2026-041`).
2. Elige **Código QR CoDi®** (en **Modo Jurado \$0.01 MXN** activo por defecto) para generar un cobro real en `api.pey.mx`, y usa **Simular confirmación** o paga desde tu app bancaria.
3. Abre **Ver / Imprimir factura** (verifica que una factura liquidada oculta el QR para evitar doble cobro), revisa la pestaña **Conciliación** y exporta tu póliza en **CSV** desde **Menú**.

## Flujo de arquitectura

```mermaid
sequenceDiagram
    participant C as Cliente
    participant F as ConciliaYa (Facturación + Backend)
    participant P as pey API (QR / Push / Payment Link / Bank Account / Transactions)

    F->>P: POST /codi/qr, /codi/pn o /payment-link/create (isMultiplePayments: true)
    P-->>F: QR CoDi®, Push o Checkout Link
    C->>P: Paga saldo total o abono ($0 comisión CoDi®)
    P->>F: Webhook firmado HMAC-SHA256 (codi.* / payment_link.status_updated)
    F->>P: GET /transaction/api-key (Conciliación directa)
    F-->>F: Cruza folio y marca factura Conciliada ✓
```

## Capacidades del API de `pey` integradas

| Endpoint `pey` | Uso en ConciliaYa | Beneficio |
|---|---|---|
| `POST /codi/qr` | QR CoDi® por monto exacto o parcial | Cobro sin pasarela ni comisiones |
| `POST /codi/pn` | Notificación Push al celular del cliente | Pago biométrico en 1 toque |
| `POST /payment-link/create` | Links de pago multi-abono (`PARTIAL → PAID`) | Abonos parciales sin perder el saldo |
| `GET /transaction/api-key` | Póliza y libro de conciliación | Cruce automático por folio |
| `POST /bank-account` | Registro programático de cuentas CLABE | Enrutamiento directo a sucursales |

## Seguridad y Cumplimiento

- **Cero custodia de fondos:** Liquidación directa cuenta-a-cuenta vía **Banxico CoDi® / SPEI** usando `pey`.
- **Verificación criptográfica:** Webhooks firmados (`standardwebhooks` / HMAC-SHA256) e idempotencia anti-duplicados.
- **Privacidad (LFPDPPP):** Sin captura de tarjetas ni contraseñas bancarias.

## Stack y Pruebas

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons.
- **Backend:** Node.js, Express 5, `qrcode`, `standardwebhooks`, integración completa con `https://api.pey.mx`.
- **Pruebas:** `node --test server/__tests__/api.test.mjs` + `npm run build`.
