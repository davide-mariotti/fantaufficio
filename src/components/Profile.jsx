import { useState } from 'react';
import { ArrowLeft, Link, Share2, Bell, CircleHelp, Repeat, LogOut, DoorOpen, Trash2, UserMinus, Coffee, Settings } from 'lucide-react';
import { version } from '../../package.json';
import { CARDS } from '../cards.js';
import { logout, leaveGroup, deleteGroup, removeMember, updateGroup } from '../firebase.js';
import { CardTile } from './Album.jsx';
import { QuorumField } from './Groups.jsx';
import { Avatar, ConfirmButton, store, NOTIFY_KEY } from './ui.jsx';

const inviteUrl = (gid) => `${location.origin}${import.meta.env.BASE_URL}?g=${gid}`;

export function Invite({ gid, group, notify, lonely = false }) {
  const url = inviteUrl(gid);
  const copy = () => navigator.clipboard.writeText(url).then(() => notify('Link copiato.'), () => notify(url));
  const share = () => navigator.share({ title: 'Fanta Ufficio', text: `Entra in "${group.name}" su Fanta Ufficio.`, url }).catch(() => {});
  return (
    <section className="card spot">
      <h2 className="card-title"><Link aria-hidden="true" />{lonely ? 'Da soli non si gioca' : 'Invita i colleghi'}</h2>
      {lonely && <p className="muted">Le catture le votano gli altri. Manda il link a chi lavora con te.</p>}
      <p className="code mono" aria-label="Codice del gruppo">{gid}</p>
      <div className="actions">
        <button className="btn btn-ghost btn-sm" onClick={copy}><Link aria-hidden="true" />Copia il link</button>
        {navigator.share && <button className="btn btn-primary btn-sm" onClick={share}><Share2 aria-hidden="true" />Condividi</button>}
      </div>
    </section>
  );
}

function GroupSettings({ gid, group, members, notify }) {
  const [name, setName] = useState(group.name);
  const [quorum, setQuorum] = useState(group.quorum);
  const changed = name.trim() !== group.name || quorum !== group.quorum;
  const save = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) return notify('Il nome deve avere almeno 2 caratteri.', 'error');
    try {
      await updateGroup(gid, { name: name.trim(), quorum });
      notify('Salvato. Il nuovo quorum vale dalle prossime catture.', 'success');
    } catch {
      notify('Non riesco a salvare.', 'error');
    }
  };
  return (
    <form className="card spot" onSubmit={save}>
      <h2 className="card-title"><Settings aria-hidden="true" />Il gruppo</h2>
      <label className="field-wrap" htmlFor="gname">
        <span className="label">Nome</span>
        <input id="gname" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
      </label>
      <QuorumField value={quorum} onChange={setQuorum} />
      {quorum >= members.length && <p className="hint warn">Siete in {members.length}: chi manda la foto non vota, quindi con {quorum} voti nessuna cattura passa. Abbassalo o invita altri.</p>}
      <button className="btn btn-ghost btn-sm" disabled={!changed}>Salva</button>
    </form>
  );
}

function Notifications({ notify }) {
  const supported = 'Notification' in window && 'serviceWorker' in navigator;
  const [on, setOn] = useState(() => supported && Notification.permission === 'granted' && store.get(NOTIFY_KEY) === 'on');
  if (!supported) return null;
  const toggle = async () => {
    if (on) { store.set(NOTIFY_KEY, ''); return setOn(false); }
    const answer = await Notification.requestPermission();
    if (answer !== 'granted') return notify('Le notifiche sono bloccate nelle impostazioni del browser.', 'error');
    store.set(NOTIFY_KEY, 'on');
    setOn(true);
  };
  return (
    <section className="card spot">
      <label className="switch">
        <input type="checkbox" checked={on} onChange={toggle} />
        <span>
          <b><Bell aria-hidden="true" />Avvisami delle catture da votare</b>
          <span className="hint">Arrivano con Fanta Ufficio aperta in un'altra scheda o in secondo piano. Ad app chiusa no: servirebbe un server, e questo gioco non ne ha.</span>
        </span>
      </label>
    </section>
  );
}

export default function Profile({ user, gid, group, members, notify, isOwner, player, self, onBack, onOpenCard, onRules, onExit, onLeave }) {
  const cards = CARDS.filter((c) => c.id in player.cards).sort((a, b) => player.cards[b.id] - player.cards[a.id]);
  const firstName = player.name.split(' ')[0];

  return (
    <div className="page">
      {onBack && <button className="btn-link" onClick={onBack}><ArrowLeft aria-hidden="true" />Classifica</button>}

      <section className="profile card spot">
        <Avatar src={player.photo} name={player.name} size={76} />
        <h1 className="profile-name">{player.name}</h1>
        <div className="stats">
          <div><b className="mono">{player.score}</b><span>punti</span></div>
          <div><b className="mono">{player.count}/{CARDS.length}</b><span>carte</span></div>
          <div><b className="mono">{player.rank}°</b><span>posto</span></div>
        </div>
      </section>

      <h2 className="section-title">{self ? 'Le tue carte' : `Le carte di ${firstName}`}</h2>
      {cards.length ? (
        <div className="grid">
          {cards.map((c) => <CardTile key={c.id} card={c} owned date={player.cards[c.id]} onOpen={onOpenCard} />)}
        </div>
      ) : <p className="empty">{self ? 'Ancora nessuna. Il primo caffè è sempre il più difficile.' : `${firstName} non ha ancora catturato niente.`}</p>}

      {!self && isOwner && (
        <ConfirmButton className="btn btn-danger btn-sm" question={`Rimuovo ${firstName}?`} onConfirm={() => removeMember(gid, player.uid).then(onBack, () => notify('Non riesco a rimuoverlo.', 'error'))}>
          <UserMinus aria-hidden="true" />Rimuovi dal gruppo
        </ConfirmButton>
      )}

      {self && (
        <div className="settings">
          <Invite gid={gid} group={group} notify={notify} />
          {isOwner ? <GroupSettings gid={gid} group={group} members={members} notify={notify} /> : (
            <section className="card spot">
              <h2 className="card-title"><Settings aria-hidden="true" />{group.name}</h2>
              <p className="muted">Una cattura passa con {group.quorum} sì e cade con {group.quorum} no. Lo decide chi ha creato il gruppo.</p>
            </section>
          )}
          <Notifications notify={notify} />
          <section className="card spot menu">
            <button className="row-btn" onClick={onRules}><CircleHelp aria-hidden="true" />Come si gioca</button>
            <button className="row-btn" onClick={() => onExit()}><Repeat aria-hidden="true" />Cambia gruppo</button>
            {isOwner ? (
              <ConfirmButton className="row-btn danger" question="Cancello tutto il gruppo, foto comprese?" onConfirm={() => onLeave(() => deleteGroup(user.uid, gid), 'Gruppo eliminato.')}>
                <Trash2 aria-hidden="true" />Elimina il gruppo
              </ConfirmButton>
            ) : (
              <ConfirmButton className="row-btn danger" question="Esco e cancello le mie foto e i miei messaggi?" onConfirm={() => onLeave(() => leaveGroup(user.uid, gid), 'Sei uscito dal gruppo.')}>
                <DoorOpen aria-hidden="true" />Esci dal gruppo
              </ConfirmButton>
            )}
            <button className="row-btn" onClick={logout}><LogOut aria-hidden="true" />Esci dall'account</button>
          </section>
          <p className="foot">
            Fanta Ufficio {version} · di <a href="https://davide-mariotti.github.io/apps/fantaufficio/">Davide Mariotti</a> ·{' '}
            <a href="https://ko-fi.com/Z0X32ATNHL"><Coffee aria-hidden="true" />Offrimi un caffè</a>
          </p>
        </div>
      )}
    </div>
  );
}
