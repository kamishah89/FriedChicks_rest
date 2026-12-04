import fs from 'fs';
const env = Object.fromEntries(fs.readFileSync('.env','utf8').split('\n').filter(Boolean).map(l=>{const i=l.indexOf('=');return [l.slice(0,i).trim(), l.slice(i+1).trim().replace(/^"|"$/g,'')];}));
const { createClient } = await import('@supabase/supabase-js');
const sb = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);
const seed = JSON.parse(fs.readFileSync('data/seed.json','utf8'));
const { data: staff } = await sb.from('staff_members').select('id,name');
const idByName = new Map(staff.map(s => [s.name, s.id]));

await sb.from('staff_attendance').delete().lte('work_date','2026-11-30');
const rows = seed.attendance
  .filter(a => a.date.startsWith('2026-11'))
  .map(a => ({ staff_id: idByName.get(a.name), work_date: a.date, status: a.status }));
for (let i = 0; i < rows.length; i += 400) {
  const { error } = await sb.from('staff_attendance').insert(rows.slice(i, i + 400));
  if (error) throw error;
}
const { count } = await sb.from('staff_attendance').select('*',{count:'exact',head:true});
console.log('restored attendance rows:', count);
