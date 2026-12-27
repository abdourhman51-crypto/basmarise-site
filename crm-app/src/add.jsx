// A clinic added by hand. One phone field: whether it is also a WhatsApp is worked out from the number itself.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useStore } from './store.jsx';
import { api } from './api.js';
import { DZ_MARKET, GULF_MARKET, JO_MARKET, JO, igHandle, isDZ, isJO } from './lib.js';
import { Button, Chip, Field, Input, Sheet, useToast } from './ui.jsx';

const BLANK = { business: '', city: '', phone: '', facebook: '', instagram: '', email: '', website: '' };
export default function AddSheet({ open, onClose, source = 'بيدي' }) {
  const { settings, sync, checkAds } = useStore(), toast = useToast(), nav = useNavigate();
  const [f, setF] = useState(BLANK), [market, setMarket] = useState(''), [busy, setBusy] = useState(false);
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value })), m = JO ? JO_MARKET : market || settings.market || DZ_MARKET;
  const submit = async e => {
    e.preventDefault();
    if (!f.business.trim()) return toast('اكتب اسم العيادة', 'error');
    setBusy(true);
    try {
      const row = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
      if (row.instagram) row.instagram = igHandle(row.instagram) || row.instagram;
      const r = await api('import', { body: { rows: [{ ...row, market: m, source }] } }); // the server refuses a clinic we already have
      if (!r.added) { toast(JO ? 'هاذ العيادة مسجلة من قبل، ولا رقمها ماشي أردني' : 'هاذ العيادة راهي عندك من قبل', 'error'); return; }
      await sync(); const id = r.ids[0];
      checkAds([id]).catch(() => { /* can be asked again from its page */ });
      toast('تزادت، وراهي تتفحص إعلاناتها'); setF(BLANK); onClose(); nav('/clinic/' + id);
    } catch (er) { toast(er.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="عيادة جديدة">
      <form onSubmit={submit} className="space-y-4">
        <Field label="اسم العيادة"><Input value={f.business} onChange={set('business')} autoFocus /></Field>
        {!JO && <div><div className="mb-1.5 text-sm font-bold">وين</div><div className="flex gap-2">{[DZ_MARKET, GULF_MARKET].map(x => <Chip key={x} selected={m === x} onClick={() => setMarket(x)}>{x}</Chip>)}</div></div>}
        <Field label="المدينة"><Input value={f.city} onChange={set('city')} /></Field>
        <Field label="الهاتف ولا الواتساب" hint={f.phone || f.city ? `الرسالة تتكتب ${isDZ({ ...f, market: m }) ? 'بالدارجة الجزائرية' : isJO({ ...f, market: m }) ? 'بالأردني' : 'بالخليجي'}` : ''}><Input type="tel" dir="ltr" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="صفحة فيسبوك"><Input dir="ltr" value={f.facebook} onChange={set('facebook')} /></Field>
        <Field label="إنستغرام"><Input dir="ltr" value={f.instagram} onChange={set('instagram')} /></Field>
        <Field label="الموقع"><Input dir="ltr" value={f.website} onChange={set('website')} /></Field>
        {!JO && <Field label="الإيميل"><Input type="email" dir="ltr" value={f.email} onChange={set('email')} /></Field>}
        <Button type="submit" variant="primary" loading={busy} className="w-full"><Plus className="size-5" />زيدها</Button>
      </form>
    </Sheet>
  );
}
