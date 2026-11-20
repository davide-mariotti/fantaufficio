import { Avatar, Points } from './ui.jsx';
import { Invite } from './Profile.jsx';

export default function Standings({ user, gid, group, members, notify, onOpen }) {
  return (
    <div className="page">
      <header className="page-head">
        <p className="kicker">Classifica · {members.length} {members.length === 1 ? 'giocatore' : 'giocatori'}</p>
        <h1 className="h-section">Chi comanda <span className="serif grad">davvero</span>.</h1>
      </header>

      <ol className="standings">
        {members.map((r) => (
          <li key={r.uid}>
            <button className={`stand place-${r.rank} ${r.uid === user.uid ? 'is-me' : ''}`} onClick={() => onOpen(r.uid)}>
              <span className="stand-rank mono">{r.rank}</span>
              <Avatar src={r.photo} name={r.name} size={42} />
              <span className="stand-name">
                <b>{r.name}{r.uid === user.uid && <em> · tu</em>}</b>
                <small>{r.count} {r.count === 1 ? 'carta' : 'carte'}</small>
              </span>
              <Points value={r.score} />
            </button>
          </li>
        ))}
      </ol>

      {members.length < 3 && <Invite gid={gid} group={group} notify={notify} lonely />}
    </div>
  );
}
