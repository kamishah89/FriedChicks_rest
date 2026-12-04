import supabase from './db-client.js';
import { loadAll, attendanceFactor, monthDays, monthOf, monthClosed } from '../lib/server/calc.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const data = await loadAll(supabase);
      const month = req.query.month && req.query.month !== 'all' ? req.query.month : null;
      const marked = Array.from(new Set(data.attendance.map((a) => a.work_date))).sort();
      const days = month ? monthDays(month) : marked;
      const scoped = month ? data.attendance.filter((a) => monthOf(a.work_date) === month) : data.attendance;
      const map = new Map();
      for (const a of scoped) map.set(`${a.staff_id}|${a.work_date}`, a.status);
      const staff = data.staff.map((s) => {
        const own = scoped.filter((a) => a.staff_id === s.id);
        const payroll = own.reduce((sum, a) => sum + Number(s.salary) * attendanceFactor(a.status), 0);
        const present = own.filter((a) => attendanceFactor(a.status) === 1).length;
        const half = own.filter((a) => attendanceFactor(a.status) === 0.5).length;
        const marked = own.filter((a) => String(a.status || '').trim() !== '').length;
        return {
          ...s,
          payroll,
          present_days: present,
          half_days: half,
          absent_days: Math.max(marked - present - half, 0),
          pending_days: Math.max(own.length - marked, 0),
        };
      });
      const dailyTotals = days.map((d) => ({
        date: d,
        amount: staff.reduce((sum, s) => {
          const st = map.get(`${s.id}|${d}`);
          return sum + Number(s.salary) * attendanceFactor(st);
        }, 0),
      }));
      return res.status(200).json({
        staff,
        days,
        month: month || 'all',
        matrix: scoped.map((a) => ({
          id: a.id,
          staff_id: a.staff_id,
          work_date: a.work_date,
          status: a.status,
        })),
        daily_totals: dailyTotals,
        month_payroll: dailyTotals.reduce((s, d) => s + d.amount, 0),
      });
    }

    if (req.method === 'POST') {
      const { name, salary, role } = req.body || {};
      if (!name || !String(name).trim()) return res.status(400).json({ error: 'Employee name is required' });
      const { data, error } = await supabase
        .from('staff_members')
        .insert({
          name: String(name).trim(),
          salary: Number(salary) || 0,
          role: role || 'Staff',
        })
        .select()
        .single();
      if (error) throw error;

      // A new employee gets an attendance slot for every day of the periods
      // that are still open — no manual day-by-day adding.
      const { data: openMonths } = await supabase.from('months').select('month').eq('status', 'open');
      const rows = [];
      for (const m of openMonths || []) {
        for (const date of monthDays(m.month)) {
          rows.push({ staff_id: data.id, work_date: date, status: '' });
        }
      }
      for (let i = 0; i < rows.length; i += 400) {
        const { error: aErr } = await supabase
          .from('staff_attendance')
          .insert(rows.slice(i, i + 400));
        if (aErr) throw aErr;
      }

      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, staff_id, work_date, status, name, salary, role, all } = req.body || {};
      if ((staff_id || all) && work_date) {
        if (await monthClosed(supabase, monthOf(work_date))) {
          return res.status(403).json({ error: 'This period is closed. Reopen it before editing.' });
        }
        // bulk: mark the whole team for one day in a single request
        if (all) {
          const { data: team } = await supabase.from('staff_members').select('id').order('id');
          const ids = (team || []).map((t) => t.id);
          const { data: existing } = await supabase
            .from('staff_attendance')
            .select('id,staff_id')
            .eq('work_date', work_date)
            .in('staff_id', ids.length ? ids : [-1]);
          const existingByStaff = new Map((existing || []).map((e) => [e.staff_id, e.id]));
          const toInsert = [];
          for (const sid of ids) {
            if (existingByStaff.has(sid)) {
              await supabase.from('staff_attendance').update({ status: status || '' }).eq('id', existingByStaff.get(sid));
            } else {
              toInsert.push({ staff_id: sid, work_date: work_date, status: status || '' });
            }
          }
          if (toInsert.length) {
            const { error: insErr } = await supabase.from('staff_attendance').insert(toInsert);
            if (insErr) throw insErr;
          }
          return res.status(200).json({ ok: true, updated: ids.length });
        }
        const { data: existing } = await supabase
          .from('staff_attendance')
          .select('id')
          .eq('staff_id', staff_id)
          .eq('work_date', work_date)
          .maybeSingle();
        if (existing) {
          const { data, error } = await supabase
            .from('staff_attendance')
            .update({ status: status || '' })
            .eq('id', existing.id)
            .select()
            .single();
          if (error) throw error;
          return res.status(200).json(data);
        }
        const { data, error } = await supabase
          .from('staff_attendance')
          .insert({ staff_id, work_date, status: status || '' })
          .select()
          .single();
        if (error) throw error;
        return res.status(201).json(data);
      }
      if (!id) return res.status(400).json({ error: 'id is required' });
      const patch = {};
      if (name !== undefined) patch.name = String(name).trim();
      if (salary !== undefined) patch.salary = Number(salary) || 0;
      if (role !== undefined) patch.role = role;
      // A closed period must stay immutable, and its payroll is derived from
      // the wage rate — so wage changes are locked while any period is closed.
      if (salary !== undefined) {
        const { data: closed } = await supabase
          .from('months')
          .select('month,label')
          .eq('status', 'closed')
          .limit(1);
        if (closed && closed.length) {
          return res.status(403).json({
            error: `The wage rate is locked while ${closed[0].label} is closed. Reopen it to change the rate.`,
          });
        }
      }
      const { data, error } = await supabase
        .from('staff_members')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id is required' });
      const { error: attErr } = await supabase.from('staff_attendance').delete().eq('staff_id', id);
      if (attErr) throw attErr;
      const { error } = await supabase.from('staff_members').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('staff error:', err);
    return res.status(500).json({ error: err.message });
  }
}
