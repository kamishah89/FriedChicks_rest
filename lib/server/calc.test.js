import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDailyRows } from './calc.js';

test('salary history changes payroll from its effective month without rewriting prior months', () => {
  const data = {
    daily: [{ date: '2026-10-31' }, { date: '2026-11-01' }, { date: '2026-12-01' }],
    notes: [],
    staff: [{ id: 1, salary: 250 }],
    attendance: [
      { staff_id: 1, work_date: '2026-10-31', status: 'P' },
      { staff_id: 1, work_date: '2026-11-01', status: 'P' },
      { staff_id: 1, work_date: '2026-12-01', status: 'P' },
    ],
    salaryHistory: [
      { staff_id: 1, effective_month: '0000-01', salary: 100 },
      { staff_id: 1, effective_month: '2026-11', salary: 200 },
      { staff_id: 1, effective_month: '2026-12', salary: 250 },
    ],
    customerTx: [],
    vendorTx: [],
  };

  const rows = buildDailyRows(data);

  assert.deepEqual(
    rows.map(({ date, salaries }) => [date, salaries]),
    [
      ['2026-10-31', 100],
      ['2026-11-01', 200],
      ['2026-12-01', 250],
    ],
  );
});
