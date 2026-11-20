import { useEffect, useRef, useState } from 'react';
import { Camera, Send, RotateCcw, ImagePlus, Check, Target } from 'lucide-react';
import { cardImage } from '../cards.js';
import { claimBlock } from '../game.js';
import { sendClaim } from '../firebase.js';
import { readPhoto, coverFaces, coverAt, toJpeg } from '../photo.js';
import { Sheet, RarityTag, Points, Avatar, Spinner, dateOnly } from './ui.jsx';

function facesText(n) {
  if (n < 0) return 'Non sono riuscito a cercare i volti: coprili tu.';
  if (n === 0) return 'Non ho trovato volti.';
  return n === 1 ? 'Ho coperto un volto.' : `Ho coperto ${n} volti.`;
}

export default function CardSheet({ card, user, gid, group, members, claims, notify, owned, onClose, onSent }) {
  const [step, setStep] = useState('info'); // info, work, ready, sending
  const [faces, setFaces] = useState(0);
  const file = useRef(null);
  const canvas = useRef(null);
  const holder = useRef(null);
  const input = useRef(null);
  const block = owned ? null : claimBlock(claims, user.uid, card.id);
  const holders = members.filter((m) => card.id in m.cards);

  const load = async (f) => {
    if (!f) return;
    file.current = f;
    setStep('work');
    try {
      const c = await readPhoto(f);
      setFaces(await coverFaces(c));
      canvas.current = c;
      setStep('ready');
    } catch (e) {
      console.error(e);
      notify("Non riesco a leggere questa foto. Provane un'altra.", 'error');
      setStep('info');
    }
  };

  // the working canvas itself is what you see and tap
  useEffect(() => {
    if (step === 'ready' || step === 'sending') holder.current?.replaceChildren(canvas.current);
  }, [step]);

  const tap = (e) => {
    const c = canvas.current;
    if (step !== 'ready' || e.target !== c) return;
    const r = c.getBoundingClientRect();
    coverAt(c, ((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height);
  };

  const send = async () => {
    setStep('sending');
    try {
      await sendClaim(user.uid, gid, card.id, group.quorum, toJpeg(canvas.current));
      notify('Foto in chat. Ora tocca agli altri.', 'success');
      onSent();
    } catch (e) {
      console.error(e);
      notify('Invio non riuscito. Riprova.', 'error');
      setStep('ready');
    }
  };

  const picker = (
    <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { load(e.target.files[0]); e.target.value = ''; }} />
  );

  if (step !== 'info') {
    return (
      <Sheet title={`Cattura: ${card.name}`} onClose={onClose}>
        {picker}
        <p className="kicker">Cattura</p>
        <h2 className="sheet-title">{card.name}</h2>
        <p className="challenge-inline"><Target aria-hidden="true" />{card.challenge}</p>
        {step === 'work' ? (
          <div className="photo-wait"><Spinner label="Cerco i volti da coprire..." /></div>
        ) : (
          <>
            <p className="hint">{facesText(faces)} Tocca la foto per coprire altro: facce, badge, nomi sugli schermi.</p>
            <div className="photo" ref={holder} onClick={tap} />
            <div className="actions">
              <button className="btn btn-ghost btn-sm" onClick={() => load(file.current)} disabled={step === 'sending'}><RotateCcw aria-hidden="true" />Ricomincia</button>
              <button className="btn btn-ghost btn-sm" onClick={() => input.current.click()} disabled={step === 'sending'}><ImagePlus aria-hidden="true" />Altra foto</button>
              <button className="btn btn-primary grow" onClick={send} disabled={step === 'sending'}>
                <Send aria-hidden="true" />{step === 'sending' ? 'Invio...' : 'Manda in chat'}
              </button>
            </div>
            <p className="hint">La vede solo il tuo gruppo.</p>
          </>
        )}
      </Sheet>
    );
  }

  return (
    <Sheet title={card.name} onClose={onClose}>
      {picker}
      <div className={`sheet-art r-${card.rarity}`}>
        <img src={cardImage(card.id)} alt="" width="512" height="512" />
      </div>
      <div className="sheet-meta">
        <RarityTag rarity={card.rarity} />
        <Points value={card.points} />
      </div>
      <h2 className="sheet-title">{card.name}</h2>
      <p className="muted">{card.description}</p>

      <div className="challenge">
        <p className="kicker"><Target aria-hidden="true" />La sfida</p>
        <p>{card.challenge}</p>
      </div>

      <div className="holders">
        {holders.length ? (
          <>
            <span className="avatars">{holders.slice(0, 5).map((m) => <Avatar key={m.uid} src={m.photo} name={m.name} size={26} />)}</span>
            <span className="muted">Ce l'{holders.length === 1 ? 'ha' : 'hanno'} {holders.map((m) => m.name.split(' ')[0]).join(', ')}.</span>
          </>
        ) : <span className="muted">Nessuno del gruppo l'ha ancora catturata.</span>}
      </div>

      {owned ? (
        <p className="owned"><Check aria-hidden="true" />Tua dal {dateOnly(owned)}.</p>
      ) : block ? (
        <p className="hint">{block}</p>
      ) : (
        <button className="btn btn-primary btn-lg wide" onClick={() => input.current.click()}>
          <Camera aria-hidden="true" />Cattura
        </button>
      )}
    </Sheet>
  );
}
