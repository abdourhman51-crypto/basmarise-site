import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { norm, today, WON } from '../lib.js';
import { Plus, Pencil, Trash2, Phone, Building2, PartyPopper } from 'lucide-react';
import { list, save, del } from '../api.js';
import { desk, DeskButton } from '../clinicdesk.jsx';
import { Card, Empty, Button, Badge, Sheet, Field, Input, Select, Textarea, Spinner, useToast } from '../ui.jsx';

const STATUS = ['نشط', 'متوقف', 'منتهي'];
const STATUS_TONE = { 'نشط': 'green', 'متوقف': 'amber', 'منتهي': 'gray' };
const EMPTY = { business: '', owner: '', phone: '', fee: '', start: '', status: 'نشط', notes: '' };

export default function Clients() {
  const toast = useToast(), { leads } = useStore();
  const [rows, setRows] = useState(null); // null = loading
  const [desks, setDesks] = useState(null); // clinics that have their own appointment desk
  const loadDesks = useCallback(() => desk('clinics').then(setDesks, () => {}), []);
  useEffect(() => { loadDesks(); }, [loadDesks]);
  const [editing, setEditing] = useState(null); // row object (new rows have no id) or null
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setRows(await list('clients')); setError(''); }
    catch (e) { setError(e.message); setRows(r => r || []); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = r => { setEditing(r); setForm({ ...EMPTY, ...(r || {}) }); };
  const close = () => setEditing(null);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async e => {
    e.preventDefault();
    if (!form.business.trim()) { toast('اكتب اسم العيادة', 'error'); return; }
    setSaving(true);
    try {
      const row = await save('clients', { ...form, business: form.business.trim() });
      setRows(rs => rs.some(x => x.id === row.id) ? rs.map(x => x.id === row.id ? { ...x, ...row } : x) : [...rs, row]);
      toast('تحفظ');
      close();
    } catch (err) { toast(err.message, 'error'); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    if (!editing?.id) return;
    if (!window.confirm(`نحذفو «${editing.business}»؟ ما ترجعش من بعد`)) return;
    setSaving(true);
    try {
      await del('clients', editing.id);
      setRows(rs => rs.filter(x => x.id !== editing.id));
      toast('تحذف');
      close();
    } catch (err) { toast(err.message, 'error'); }
    finally { setSaving(false); }
  };

  const active = (rows || []).filter(r => r.status === 'نشط').length;
  // won in the clinics list and not written here yet: one press fills the form
  const won = rows ? leads.filter(l => l.stage === WON && !rows.some(r => norm(r.business) === norm(l.business))) : [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">الزبائن</h1>
          {rows && <p className="text-sm text-muted">{active} نشط من {rows.length}</p>}
        </div>
        <Button onClick={() => open(null)}><Plus className="size-5" />زبون جديد</Button>
      </div>

      {error && <Card className="text-base text-red-700">{error}</Card>}

      {won.map(l => (
        <div key={l.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-teal/10 p-4">
          <PartyPopper className="size-6 shrink-0 text-brand" /><span className="min-w-0 flex-1 font-bold [overflow-wrap:anywhere]">{l.business} ولات زبون عندك</span>
          <Button variant="primary" onClick={() => open({ business: l.business, owner: l.owner || '', phone: l.whatsapp || l.phone || '', start: today() })}>سجلها</Button>
        </div>
      ))}

      {rows === null ? (
        <div className="grid place-items-center py-12 text-brand"><Spinner className="size-8" /></div>
      ) : rows.length === 0 ? won.length ? null : (
        <Empty icon={Building2} title="ما كان حتى زبون مازال" hint="كي تتفق مع عيادة وتبدا معاها سجلها هنا" />
      ) : (
        <div className="grid grid-cols-1 gap-3 [overflow-wrap:anywhere] *:min-w-0 md:grid-cols-2">
          {rows.map(r => (
            <Card key={r.id} className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-extrabold">{r.business}</h2>
                  {r.owner && <p className="text-sm text-muted">{r.owner}</p>}
                </div>
                <Badge tone={STATUS_TONE[r.status] || 'gray'}>{r.status || 'نشط'}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-sand p-2.5"><div className="text-muted">الاشتراك</div><div className="text-base font-bold">{r.fee ? `$${r.fee}` : '—'}</div></div>
                <div className="rounded-xl bg-sand p-2.5"><div className="text-muted">تاريخ البداية</div><div className="text-base font-bold">{r.start || '—'}</div></div>
              </div>
              {r.notes && <p className="line-clamp-2 text-sm text-muted">{r.notes}</p>}
              {desks && <DeskButton client={r} clinic={desks.find(d => d.client === r.id)} onChange={loadDesks} />}
              <div className="mt-auto flex gap-2">
                {r.phone && (
                  <a href={`tel:${r.phone}`} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl border border-navy/10 bg-white font-bold"><Phone className="size-4" />اتصل</a>
                )}
                <Button variant="ghost" className="flex-1" onClick={() => open(r)}><Pencil className="size-4" />تعديل</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Sheet open={editing !== null} onClose={close} title={editing?.id ? 'تعديل زبون' : 'زبون جديد'}>
        <form onSubmit={submit} className="space-y-4 pb-2">
          <Field label="اسم العيادة"><Input value={form.business} onChange={set('business')} autoFocus /></Field>
          <Field label="صاحب العيادة"><Input value={form.owner} onChange={set('owner')} /></Field>
          <Field label="الواتساب"><Input type="tel" dir="ltr" value={form.phone} onChange={set('phone')} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="الاشتراك ($)"><Input type="number" inputMode="decimal" min="0" value={form.fee} onChange={set('fee')} /></Field>
            <Field label="تاريخ البداية"><Input type="date" value={form.start} onChange={set('start')} /></Field>
          </div>
          <Field label="الحالة">
            <Select value={form.status} onChange={set('status')}>
              {STATUS.map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="ملاحظات"><Textarea rows={3} value={form.notes} onChange={set('notes')} /></Field>
          <div className="flex gap-2 pt-2">
            <Button type="submit" loading={saving} className="flex-1">حفظ</Button>
            {editing?.id && (
              <Button type="button" variant="danger" onClick={remove} disabled={saving} aria-label="حذف"><Trash2 className="size-5" />حذف</Button>
            )}
          </div>
        </form>
      </Sheet>
    </div>
  );
}
