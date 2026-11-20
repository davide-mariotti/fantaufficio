import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Send, Check, X, Trash2, Target, CircleCheck, CircleX, ChevronDown } from 'lucide-react';
import { CARD, cardImage } from '../cards.js';
import { millis } from '../game.js';
import { sendMessage, deleteMessage, deleteClaim, vote, loadPhoto } from '../firebase.js';
import { Avatar, Points, ConfirmButton, Spinner, when } from './ui.jsx';

const FEED = 120; // newest items shown, plus every capture still waiting for your vote
const first = (name) => (name || '').split(' ')[0];

function Photo({ gid, id, alt }) {
  const [src, setSrc] = useState();
  const box = useRef(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      loadPhoto(gid, id).then((d) => setSrc(d || ''), () => setSrc(''));
    }, { rootMargin: '600px' });
    io.observe(box.current);
    return () => io.disconnect();
  }, [gid, id]);
  return (
    <div className="claim-photo" ref={box}>
      {src ? <img src={src} alt={alt} /> : src === '' ? <span>Foto non disponibile</span> : <Spinner />}
    </div>
  );
}

function Claim({ c, user, gid, who, isOwner, notify, onOpenCard }) {
  const [busy, setBusy] = useState(false);
  const card = CARD[c.cardId];
  if (!card) return null;
  const mine = c.uid === user.uid;
  const voted = c.approvals.includes(user.uid) ? 'sì' : c.rejections.includes(user.uid) ? 'no' : null;
  const name = who?.name || 'Un ex collega';

  const cast = async (approve) => {
    setBusy(true);
    try {
      if (!(await vote(gid, c.id, user.uid, approve))) notify('Questa votazione è già chiusa.');
    } catch (e) {
      console.error(e);
      notify('Voto non registrato. Riprova.', 'error');
    }
    setBusy(false);
  };

  const remove = () => deleteClaim(gid, c.id).catch(() => notify('Non riesco a eliminarla.', 'error'));

  return (
    <article id={`c-${c.id}`} className={`claim is-${c.status}`}>
      <header className="claim-head">
        <Avatar src={who?.photo} name={name} size={34} />
        <div className="claim-who"><b>{name}</b><small>{when(millis(c.createdAt))}</small></div>
        {(mine || isOwner) && (
          <ConfirmButton className="btn btn-quiet btn-xs" question="Elimino?" onConfirm={remove} aria-label="Elimina la cattura">
            <Trash2 aria-hidden="true" />
          </ConfirmButton>
        )}
      </header>

      <button className={`claim-card r-${card.rarity}`} onClick={() => onOpenCard(card.id)}>
        <img src={cardImage(card.id)} alt="" width="52" height="52" />
        <span className="claim-card-text"><small>dice di aver catturato</small><b>{card.name}</b></span>
        <Points value={card.points} />
      </button>

      <Photo gid={gid} id={c.id} alt={`La foto di ${name} per ${card.name}`} />
      <p className="claim-challenge"><Target aria-hidden="true" />{card.challenge}</p>

      <div className="tally" aria-label={`${c.approvals.length} sì e ${c.rejections.length} no su ${c.need}`}>
        <span className="tally-yes"><i style={{ width: `${Math.min(1, c.approvals.length / c.need) * 100}%` }} /></span>
        <span className="mono">{c.approvals.length}/{c.need} sì</span>
        <span className="tally-no"><i style={{ width: `${Math.min(1, c.rejections.length / c.need) * 100}%` }} /></span>
        <span className="mono">{c.rejections.length}/{c.need} no</span>
      </div>

      {c.status === 'approved' ? (
        <p className="verdict ok"><CircleCheck aria-hidden="true" />Approvata: +{card.points} punti a {first(name)}.</p>
      ) : c.status === 'rejected' ? (
        <p className="verdict ko"><CircleX aria-hidden="true" />Respinta. Sarà per la prossima.</p>
      ) : mine ? (
        <p className="hint">Tocca agli altri: servono {c.need} sì. Tu non voti.</p>
      ) : voted ? (
        <p className="hint">Hai votato {voted}. Il voto non si cambia.</p>
      ) : (
        <div className="vote">
          <button className="btn btn-yes" onClick={() => cast(true)} disabled={busy}><Check aria-hidden="true" />Vale</button>
          <button className="btn btn-no" onClick={() => cast(false)} disabled={busy}><X aria-hidden="true" />Non vale</button>
        </div>
      )}
    </article>
  );
}

function Bubble({ m, user, gid, who, isOwner, notify }) {
  const [open, setOpen] = useState(false);
  const mine = m.uid === user.uid;
  const name = who?.name || 'Un ex collega';
  return (
    <div className={`bubble ${mine ? 'out' : 'in'}`}>
      {!mine && <Avatar src={who?.photo} name={name} size={28} />}
      <div className="bubble-body" onClick={() => (mine || isOwner) && setOpen(!open)}>
        {!mine && <b>{name}</b>}
        <p>{m.text}</p>
        <small>{when(millis(m.createdAt))}</small>
      </div>
      {open && (
        <ConfirmButton className="btn btn-quiet btn-xs" question="Elimino?" onConfirm={() => deleteMessage(gid, m.id).catch(() => notify('Non riesco a eliminarlo.', 'error'))}>
          <Trash2 aria-hidden="true" />
        </ConfirmButton>
      )}
    </div>
  );
}

export default function Chat({ user, gid, group, members, claims, messages, notify, isOwner, waiting, onOpenCard }) {
  const [text, setText] = useState('');
  const feedRef = useRef(null);
  const stick = useRef(true);
  const byId = useMemo(() => Object.fromEntries(members.map((m) => [m.uid, m])), [members]);

  const feed = useMemo(() => {
    const open = new Set(waiting.map((c) => c.id));
    const all = [...messages.map((m) => ({ ...m, kind: 'msg' })), ...claims.map((c) => ({ ...c, kind: 'claim' }))]
      .sort((a, b) => millis(a.createdAt) - millis(b.createdAt));
    return all.filter((x, i) => i >= all.length - FEED || open.has(x.id));
  }, [messages, claims, waiting]);

  // stay at the bottom while new things arrive, unless you scrolled up to read
  useEffect(() => {
    const onScroll = () => { stick.current = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 160; };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const toBottom = () => { if (stick.current) window.scrollTo(0, document.documentElement.scrollHeight); };
  useLayoutEffect(toBottom, [feed.length]);
  // photos load after the text and push everything down: follow them while you are at the bottom
  useEffect(() => {
    const ro = new ResizeObserver(toBottom);
    ro.observe(feedRef.current);
    return () => ro.disconnect();
  }, []);

  const send = async (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText('');
    stick.current = true;
    try {
      await sendMessage(user.uid, gid, t);
    } catch {
      setText(t);
      notify('Messaggio non inviato. Riprova.', 'error');
    }
  };

  return (
    <div className="page chat">
      {waiting.length > 0 && (
        <button className="waiting" onClick={() => document.getElementById(`c-${waiting[0].id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          {waiting.length === 1 ? 'Una cattura aspetta il tuo voto' : `${waiting.length} catture aspettano il tuo voto`}
          <ChevronDown aria-hidden="true" />
        </button>
      )}

      <div className="feed" ref={feedRef}>
        <p className="feed-start kicker">{group.name} · {members.length} {members.length === 1 ? 'persona' : 'persone'}</p>
        {feed.length === 0 && <p className="empty">Qui arrivano le foto da votare. Scegli una carta dall'album e manda la prima.</p>}
        {feed.map((x) => (x.kind === 'claim'
          ? <Claim key={x.id} c={x} user={user} gid={gid} who={byId[x.uid]} isOwner={isOwner} notify={notify} onOpenCard={onOpenCard} />
          : <Bubble key={x.id} m={x} user={user} gid={gid} who={byId[x.uid]} isOwner={isOwner} notify={notify} />))}
      </div>

      <form className="composer" onSubmit={send}>
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Scrivi al gruppo" maxLength={500} aria-label="Messaggio" enterKeyHint="send" />
        <button className="icon-btn icon-btn-accent" disabled={!text.trim()} aria-label="Invia"><Send aria-hidden="true" /></button>
      </form>
    </div>
  );
}
