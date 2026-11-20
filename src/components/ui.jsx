import { useEffect, useRef, useState } from 'react';
import { Circle, Diamond, Star, Crown, Gem, X } from 'lucide-react';
import { RARITY } from '../cards.js';

// localStorage can throw (private mode, blocked storage): the app works without it.
export const NOTIFY_KEY = 'fu.notify';
export const store = {
  get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set: (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* ignore */ } },
};

const RARITY_ICON = { comune: Circle, noncomune: Diamond, rara: Star, ultrarara: Crown };

export function RarityTag({ rarity }) {
  const Icon = RARITY_ICON[rarity];
  return (
    <span className={`rarity r-${rarity}`}>
      <Icon aria-hidden="true" />
      {RARITY[rarity]}
    </span>
  );
}

export const Points = ({ value, className = '' }) => (
  <span className={`points ${className}`}>
    <Gem aria-hidden="true" />
    {value}
  </span>
);

export function Avatar({ src, name, size = 40 }) {
  const [broken, setBroken] = useState(false);
  const initials = (name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return src && !broken ? (
    <img className="avatar" src={src} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setBroken(true)} />
  ) : (
    <span className="avatar avatar-text" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">{initials}</span>
  );
}

// Bottom sheet on phones, dialog on desktop. Esc and the backdrop close it.
export function Sheet({ title, onClose, children, wide = false }) {
  const ref = useRef(null);
  const closer = useRef(onClose);
  closer.current = onClose;
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.sheet-body').focus({ preventScroll: true }); // start on the content, not on the close button
    const close = (e) => { e.preventDefault(); closer.current(); };
    dialog.addEventListener('cancel', close);
    return () => dialog.removeEventListener('cancel', close);
  }, []);
  return (
    <dialog ref={ref} className={`sheet ${wide ? 'sheet-wide' : ''}`} aria-label={title} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="sheet-body" tabIndex={-1}>
        <button className="icon-btn sheet-close" onClick={onClose} aria-label="Chiudi"><X /></button>
        {children}
      </div>
    </dialog>
  );
}

// Destructive actions ask twice: the first tap turns the label into a question for a few seconds.
export function ConfirmButton({ onConfirm, children, question = 'Confermi?', className = 'btn btn-danger', ...rest }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button {...rest} className={`${className} ${armed ? 'armed' : ''}`} onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>
      {armed ? question : children}
    </button>
  );
}

export const Spinner = ({ label }) => (
  <span className="spinner-row" role="status">
    <span className="spinner" aria-hidden="true" />
    {label}
  </span>
);

const TIME = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' });
const DAY = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' });
export function when(ms) {
  const d = new Date(ms);
  return d.toDateString() === new Date().toDateString() ? TIME.format(d) : `${DAY.format(d)}, ${TIME.format(d)}`;
}
export const dateOnly = (ms) => new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms));
