import { useState } from 'react';
import { Search, Lock, Check, Hourglass } from 'lucide-react';
import { CARDS, RARITY, cardImage } from '../cards.js';
import { RarityTag, Points, dateOnly } from './ui.jsx';

export function CardTile({ card, owned, pending, onOpen, date, i = 0 }) {
  const state = owned ? 'owned' : pending ? 'pending' : 'locked';
  return (
    <button className={`tile r-${card.rarity} is-${state}`} style={{ '--i': i }} onClick={() => onOpen(card.id)}>
      <span className="tile-art">
        <img src={cardImage(card.id)} alt="" loading="lazy" decoding="async" width="512" height="512" />
        <span className="tile-state" title={owned ? 'Tua' : pending ? 'In votazione' : 'Da catturare'}>
          {owned ? <Check aria-hidden="true" /> : pending ? <Hourglass aria-hidden="true" /> : <Lock aria-hidden="true" />}
        </span>
      </span>
      <span className="tile-name">{card.name}</span>
      <span className="tile-foot">
        <RarityTag rarity={card.rarity} />
        <Points value={card.points} />
      </span>
      {date && <span className="tile-date">{dateOnly(date)}</span>}
    </button>
  );
}

const SHOW = [['all', 'Tutte'], ['missing', 'Da catturare'], ['owned', 'Mie']];

export default function Album({ owned, pending, onOpen }) {
  const [text, setText] = useState('');
  const [show, setShow] = useState('all');
  const [rarity, setRarity] = useState('');
  const count = Object.keys(owned).length;
  const q = text.trim().toLowerCase();

  const cards = CARDS.filter((c) =>
    (!q || `${c.name} ${c.description} ${c.challenge}`.toLowerCase().includes(q))
    && (!rarity || c.rarity === rarity)
    && (show === 'all' || (show === 'owned') === (c.id in owned)));

  return (
    <div className="page">
      <header className="page-head">
        <p className="kicker">Album · {count} di {CARDS.length}</p>
        <h1 className="h-section">Le creature <span className="serif grad">dell'ufficio</span>.</h1>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={CARDS.length} aria-valuenow={count} aria-label="Carte catturate">
          <span style={{ width: `${(count / CARDS.length) * 100}%` }} />
        </div>
      </header>

      <div className="filters">
        <label className="search">
          <Search aria-hidden="true" />
          <input className="field" type="search" placeholder="Cerca una creatura" value={text} onChange={(e) => setText(e.target.value)} aria-label="Cerca una creatura" />
        </label>
        <div className="chips" role="group" aria-label="Mostra">
          {SHOW.map(([id, label]) => (
            <button key={id} className="chip" aria-pressed={show === id} onClick={() => setShow(id)}>{label}</button>
          ))}
        </div>
        <div className="chips" role="group" aria-label="Rarità">
          {Object.entries(RARITY).map(([id, label]) => (
            <button key={id} className={`chip r-${id}`} aria-pressed={rarity === id} onClick={() => setRarity(rarity === id ? '' : id)}>{label}</button>
          ))}
        </div>
      </div>

      {cards.length ? (
        <div className="grid">
          {cards.map((c, i) => <CardTile key={c.id} card={c} owned={owned[c.id]} pending={pending.has(c.id)} onOpen={onOpen} i={Math.min(i, 12)} />)}
        </div>
      ) : (
        <p className="empty">{show === 'owned' && !count ? 'Ancora niente. La macchinetta del caffè è un buon posto per cominciare.' : 'Nessuna creatura con questi filtri.'}</p>
      )}
    </div>
  );
}
