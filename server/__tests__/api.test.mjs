import test from 'node:test';
import assert from 'node:assert/strict';

function computeReceivables(invoices) {
  const pending = invoices.reduce((acc, inv) => acc + inv.remainingAmountMxn, 0);
  const collected = invoices.reduce((acc, inv) => acc + inv.paidAmountMxn, 0);
  return { pending, collected };
}

test('ConciliaYa separates pending receivables from already collected cash', () => {
  const { pending, collected } = computeReceivables([
    { folio: 'FAC-2026-041', amountMxn: 4500, paidAmountMxn: 0, remainingAmountMxn: 4500 },
    { folio: 'FAC-2026-042', amountMxn: 3200, paidAmountMxn: 1600, remainingAmountMxn: 1600 },
    { folio: 'FAC-2026-043', amountMxn: 2800, paidAmountMxn: 2800, remainingAmountMxn: 0 },
  ]);
  assert.equal(pending, 6100);
  assert.equal(collected, 4400);
});
