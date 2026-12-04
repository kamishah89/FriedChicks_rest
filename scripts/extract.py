import openpyxl, json, datetime, re

SRC = '1796129978194_svjksaa37.xlsx'
wbv = openpyxl.load_workbook(SRC, data_only=True)

def d(v):
    if isinstance(v, datetime.datetime): return v.strftime('%Y-%m-%d')
    if isinstance(v, datetime.date): return v.strftime('%Y-%m-%d')
    return None

def num(v):
    if v is None: return 0
    if isinstance(v, bool): return 0
    if isinstance(v, (int, float)): return float(v)
    if isinstance(v, str):
        s = v.strip().replace(',', '')
        if s == '': return 0
        try: return float(s)
        except ValueError: return 0
    return 0

def s(v):
    if v is None: return ''
    return str(v).strip()

out = {}

# ---------------- DAILY CLOSING DATA ----------------
ws = wbv['DAILY CLOSING DATA']
daily = []
for r in range(2, 32):
    date = d(ws.cell(r,1).value)
    if not date: continue
    daily.append({
        'date': date,
        'computer_sale': num(ws.cell(r,2).value),
        'cash_workbook': num(ws.cell(r,3).value),
        'float_cash': num(ws.cell(r,4).value),
        'jazz_cash': num(ws.cell(r,6).value),
        'easy_paisa': num(ws.cell(r,7).value),
        'bank': num(ws.cell(r,8).value),
        'card_swipe': num(ws.cell(r,9).value),
        'advance_received': num(ws.cell(r,11).value),
        'credit_receipts': num(ws.cell(r,12).value),
        'after_closing': num(ws.cell(r,13).value),
        'after_12': num(ws.cell(r,14).value),
        'credit_to_customer': num(ws.cell(r,15).value),
        'sale_return': num(ws.cell(r,16).value),
        'discount': num(ws.cell(r,17).value),
        'other_expense': num(ws.cell(r,18).value),
        'paid_to_vendor': num(ws.cell(r,19).value),
        'status': s(ws.cell(r,24).value) or 'Closed',
    })
out['daily_closing'] = daily

# ---------------- NOTE COUNT ----------------
ws = wbv['NOTE COUNT']
notes = []
for r in range(2, 32):
    date = d(ws.cell(r,1).value)
    if not date: continue
    notes.append({
        'date': date,
        'd10': num(ws.cell(r,2).value),
        'd50': num(ws.cell(r,3).value),
        'd100': num(ws.cell(r,4).value),
        'd500': num(ws.cell(r,5).value),
        'd1000': num(ws.cell(r,6).value),
        'd5000': num(ws.cell(r,7).value),
    })
out['note_counts'] = notes

# ---------------- STAFF ----------------
ws = wbv['Staff Attendance']
staff = []
attendance = []
days = [d(ws.cell(1,c).value) for c in range(3, 33)]
for r in range(2, 30):
    name = s(ws.cell(r,1).value)
    if not name or name.upper() == 'NEW ADD ABOVE THIS ROW': continue
    salary = num(ws.cell(r,2).value)
    staff.append({'name': name, 'salary': salary})
    for i, c in enumerate(range(3, 33)):
        st = s(ws.cell(r,c).value)
        if st in ('.', ''): continue
        attendance.append({'name': name, 'date': days[i], 'status': st})
out['staff'] = staff
out['attendance'] = attendance

# ---------------- CUSTOMERS ----------------
ws = wbv['Customers']
customers = []
for r in range(2, 81):
    cid = s(ws.cell(r,1).value)
    name = s(ws.cell(r,2).value)
    if not cid and not name: continue
    customers.append({
        'code': cid, 'name': name,
        'phone': s(ws.cell(r,3).value),
        'address': s(ws.cell(r,4).value),
        'in_dashboard': r <= 64,
    })
out['customers'] = customers

# ---------------- CUSTOMER TRANSACTIONS ----------------
ws = wbv['Customer Transactions']
ct = []
for r in range(2, 200):
    date = d(ws.cell(r,1).value)
    name = s(ws.cell(r,2).value)
    if not date or not name: continue
    ct.append({
        'date': date, 'party': name,
        'description': s(ws.cell(r,3).value),
        'debit': num(ws.cell(r,4).value),
        'credit': num(ws.cell(r,5).value),
    })
out['customer_transactions'] = ct

# ---------------- VENDORS ----------------
ws = wbv['VENDOR']
vendors = []
for r in range(2, 40):
    code = s(ws.cell(r,1).value)
    name = s(ws.cell(r,2).value)
    if not code and not name: continue
    vendors.append({
        'code': code, 'name': name,
        'category': s(ws.cell(r,3).value),
        'phone': s(ws.cell(r,4).value),
        'in_dashboard': r <= 26,
    })
out['vendors'] = vendors

# ---------------- VENDOR TRANSACTIONS ----------------
ws = wbv['VENDOR Transactions']
vt = []
for r in range(2, 400):
    date = d(ws.cell(r,1).value)
    name = s(ws.cell(r,2).value)
    if not date or not name: continue
    vt.append({
        'date': date, 'party': name,
        'description': s(ws.cell(r,3).value),
        'debit': num(ws.cell(r,4).value),
        'credit': num(ws.cell(r,5).value),
    })
out['vendor_transactions'] = vt

with open('data/seed.json','w') as f:
    json.dump(out, f, indent=1)

# ------- verification -------
def norm(x): return re.sub(r'\s+',' ', x.strip()).lower()
bal = {}
for t in out['customer_transactions']:
    k = norm(t['party']); bal[k] = bal.get(k,0) + t['debit'] - t['credit']
tot = 0; dash = 0; cnt=0; pos=0
for c in out['customers']:
    b = bal.get(norm(c['name']), 0)
    if c['in_dashboard']:
        dash += b; cnt += 1
        if b > 0: pos += 1
print('customers in dashboard range:', cnt, 'sum balance:', dash, '>0 count:', pos, pos/cnt)
vbal = {}
for t in out['vendor_transactions']:
    k = norm(t['party']); vbal[k] = vbal.get(k,0) + t['debit'] - t['credit']
vtot=0; vcnt=0; vneg=0
for v in out['vendors']:
    b = vbal.get(norm(v['name']), 0)
    if v['in_dashboard']:
        vtot += b; vcnt+=1
        if b < 0: vneg+=1
print('vendors in dashboard range:', vcnt, 'sum balance:', vtot, 'abs:', abs(vtot), '<0 count:', vneg, vneg/vcnt)
print('daily computer sale total:', sum(x['computer_sale'] for x in out['daily_closing']))
print('note total check:', sum(n['d10']*10+n['d50']*50+n['d100']*100+n['d500']*500+n['d1000']*1000+n['d5000']*5000 for n in out['note_counts']))
print('workbook cash total:', sum(x['cash_workbook'] for x in out['daily_closing']))
print('staff count:', len(out['staff']), 'attendance rows:', len(out['attendance']))
print('customers:', len(out['customers']), 'ct rows:', len(out['customer_transactions']))
print('vendors:', len(out['vendors']), 'vt rows:', len(out['vendor_transactions']))
# staff daily payroll
from collections import defaultdict
daily_pay = defaultdict(float)
for a in out['attendance']:
    st = a['status'].upper()
    f = 1.0 if st in ('P','PRESENT') else (0.5 if st in ('H','HD','HALF','HALF DAY') else 0.0)
    for m in out['staff']:
        if m['name'] == a['name']:
            daily_pay[a['date']] += m['salary']*f
            break
print('payroll Nov1/2/30:', daily_pay.get('2026-11-01'), daily_pay.get('2026-11-02'), daily_pay.get('2026-11-30'))
print('payroll total:', sum(daily_pay.values()))
print('unmatched attendance names:', set(a['name'] for a in out['attendance']) - set(m['name'] for m in out['staff']))
