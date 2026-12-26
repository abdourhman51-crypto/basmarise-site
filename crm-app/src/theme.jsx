// Day or night: the owner's own choice, kept on this device. index.html puts it on before the first paint.
import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const isDark = () => document.documentElement.dataset.theme === 'dark';
function setDark(on) {
  if (on) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
  try { localStorage.setItem('br_theme', on ? 'dark' : 'light'); } catch { /* private window: this visit only */ }
  dispatchEvent(new Event('br-theme'));
}
export function ThemeButton({ className = '', label = false }) {
  const [dark, set] = useState(isDark);
  useEffect(() => { const f = () => set(isDark()); addEventListener('br-theme', f); return () => removeEventListener('br-theme', f); }, []);
  const name = dark ? 'الوضع النهاري' : 'الوضع الليلي', Icon = dark ? Sun : Moon;
  return <button type="button" onClick={() => setDark(!dark)} aria-label={name} title={name} className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-3 rounded-xl transition active:scale-95 ${className}`}><Icon className="size-5" />{label && name}</button>;
}
