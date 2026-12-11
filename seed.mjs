import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const env = Object.fromEntries(
  fs.readFileSync('.env', 'utf8').split('\n').filter(Boolean).map((l) => {
    const i = l.indexOf('=');
    return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, '')];
  }),
);
const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

const seed = JSON.parse(fs.readFileSync('data/seed.json', 'utf8'));

const ROLES = {
  'Andaleeb ahmed': 'Waiter', 'M. Ali': 'Counter', Mohsin: 'Counter', Qasam: 'Kitchen', Saqib: 'Kitchen',
  Adeel: 'Kitchen', Waleed: 'Waiter', Adil: 'Waiter', Umair: 'Waiter', Ammar: 'Waiter', Abdullah: 'Waiter',
  'Ali Hassan W': 'Cashier', Asad: 'Delivery', 'Allah Yar': 'Kitchen', 'M. Aslam': 'Chef', 'Naveed (BBQ)': 'BBQ',
  'Zain (BBQ)': 'BBQ', 'M.Awais': 'Chef', 'ALi (pak Ada)/Ghazanfar': 'Pak Ada', 'Husain (pak Ada)': 'Pak Ada',
  'Ahmed Sharef (kitcn)': 'Kitchen', Hammad: 'Kitchen', Saifullah: 'Kitchen', 'Usman (Tandoor)': 'Tandoor',
  'M Naved (Tandoor)': 'Tandoor', 'Allah Dita': 'Kitchen', Shabh: 'Kitchen', 'AMAR KITCHEN': 'Kitchen',
};

async function insertChunked(table, rows, chunk = 200) {
  let inserted = 0;
  for (let i = 0; i < rows.length; i += chunk) {
    const chunkRows = rows.slice(i, i + chunk);
    const { data, error } = await supabase.from(table).insert(chunkRows).select();
    if (error) throw new Error(`${table}: ${error.message}`);
    inserted += data.length;
  }
  console.log(`  ${table}: ${inserted} rows`);
  return inserted;
}

async function wipe() {
  for (const t of ['staff_salary_history', 'staff_attendance', 'staff_members', 'daily_closing', 'note_counts',
                   'customer_transactions', 'customers', 'vendor_transactions', 'vendors', 'months']) {
    await supabase.from(t).delete().neq('id', -1);
  }
  console.log('cleared existing rows');
}

async function main() {
  await wipe();

  // daily closing
  await insertChunked('daily_closing', seed.daily_closing.map((r) => ({
    date: r.date,
    computer_sale: r.computer_sale,
    float_cash: r.float_cash,
    jazz_cash: r.jazz_cash,
    easy_paisa: r.easy_paisa,
    bank: r.bank,
    card_swipe: r.card_swipe,
    advance_received: r.advance_received,
    credit_receipts: r.credit_receipts,
    after_closing: r.after_closing,
    after_12: r.after_12,
    credit_to_customer: r.credit_to_customer,
    sale_return: r.sale_return,
    discount: r.discount,
    other_expense: r.other_expense,
    paid_to_vendor: r.paid_to_vendor,
    status: r.status || 'Closed',
  })));

  // note counts
  await insertChunked('note_counts', seed.note_counts.map((r) => ({
    date: r.date, d10: r.d10, d50: r.d50, d100: r.d100, d500: r.d500, d1000: r.d1000, d5000: r.d5000,
  })));

  // staff
  await insertChunked('staff_members', seed.staff.map((s) => ({
    name: s.name, salary: s.salary, role: ROLES[s.name] || 'Staff',
  })));
  const { data: staffRows } = await supabase.from('staff_members').select('id,name,salary');
  await insertChunked('staff_salary_history', staffRows.map((s) => ({
    staff_id: s.id, effective_month: '0000-01', salary: s.salary,
  })));
  const idByName = new Map(staffRows.map((s) => [s.name, s.id]));

  await insertChunked('staff_attendance', seed.attendance.map((a) => ({
    staff_id: idByName.get(a.name), work_date: a.date, status: a.status,
  })), 250);

  // customers
  await insertChunked('customers', seed.customers.map((c) => ({
    code: c.code, name: c.name, phone: c.phone, address: c.address,
    opening_balance: c.code === 'C-071' ? 1500 : 0,
    in_dashboard: c.in_dashboard,
  })));

  await insertChunked('customer_transactions', seed.customer_transactions.map((t) => ({
    tx_date: t.date, party: t.party, description: t.description, debit: t.debit, credit: t.credit,
  })));

  // vendors
  await insertChunked('vendors', seed.vendors.map((v) => ({
    code: v.code, name: v.name, category: v.category, phone: v.phone,
    opening_balance: 0, in_dashboard: v.in_dashboard,
  })));

  await insertChunked('vendor_transactions', seed.vendor_transactions.map((t) => ({
    tx_date: t.date, party: t.party, description: t.description, debit: t.debit, credit: t.credit,
  })));

  // closing periods (Nov 2026 is complete but still open until the owner closes it)
  await insertChunked('months', [{
    month: '2026-11',
    label: 'November 2026',
    status: 'open',
    opening_cash: 0,
    closing_cash: 0,
  }]);

  console.log('seed complete');
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});
