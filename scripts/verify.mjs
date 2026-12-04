import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import { loadAll, dashboardPayload, buildDailyRows, dailyTotals, customerLedger, vendorLedger } from '../lib/server/calc.js';

const env = Object.fromEntries(fs.readFileSync('.env','utf8').split('\n').filter(Boolean).map(l=>{const i=l.indexOf('=');return [l.slice(0,i).trim(), l.slice(i+1).trim().replace(/^"|"$/g,'')];}));
const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);
const data = await loadAll(supabase);
const p = dashboardPayload(data, null);
console.log('KPIs');
for (const [k,v] of Object.entries(p.kpis)) console.log('  ', k, typeof v === 'number' ? Math.round(v*10000)/10000 : v);
console.log('receivables', p.receivables.active_accounts, Math.round(p.receivables.total), (p.receivables.positive_pct*100).toFixed(4)+'%', p.receivables.top?.name, p.receivables.top?.amount);
console.log('payables', p.payables.active_accounts, Math.round(p.payables.total), (p.payables.negative_pct*100).toFixed(2)+'%', p.payables.top?.name, p.payables.top?.amount, 'coverage', p.payables.coverage.toFixed(4));
console.log('payment channels', p.payment_channels.map(c=>`${c.label}:${Math.round(c.amount)} (${(c.share*100).toFixed(2)}%)`).join(' | '));
console.log('expense cats', p.expense_categories.map(c=>`${c.label}:${Math.round(c.amount)}`).join(' | '));
const rows = buildDailyRows(data);
const t = dailyTotals(rows);
console.log('daily totals: sales', t.computer_sale, 'U', t.total_expense, 'V', t.expected_closing, 'W', t.variance, 'Z', t.payment, 'Y', t.received_customer, 'T', t.salaries);
const cust = customerLedger(data);
console.log('customer ledger rows', cust.length, 'sum', cust.reduce((s,c)=>s+c.balance,0));
const vend = vendorLedger(data);
console.log('vendor ledger rows', vend.length, 'sum', vend.reduce((s,v)=>s+v.balance,0));
