import { useEffect, useState } from 'react';
import { Users, Plus, LogIn, ChevronRight, LogOut } from 'lucide-react';
import { myGroups, createGroup, joinGroup, findGroup, logout } from '../firebase.js';
import { cleanCode, QUORUM } from '../game.js';
import { Spinner } from './ui.jsx';

const firstName = (user) => (user.displayName || '').split(' ')[0];

export function QuorumField({ value, onChange, id = 'quorum' }) {
  return (
    <label className="field-wrap" htmlFor={id}>
      <span className="label">Voti per decidere una cattura</span>
      <select id={id} className="field" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {Array.from({ length: QUORUM.max }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      <span className="hint">Chi manda la foto non vota. In cinque, con 3 basta la maggioranza degli altri.</span>
    </label>
  );
}

export function Groups({ user, notify, onPick }) {
  const [list, setList] = useState();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [quorum, setQuorum] = useState(QUORUM.default);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    myGroups(user.uid).then(setList, () => setList([]));
  }, [user.uid]);

  const join = async (e) => {
    e.preventDefault();
    const c = cleanCode(code);
    if (!c) return notify('Il codice è di 8 caratteri, lettere e numeri.', 'error');
    setBusy(true);
    try {
      const g = await findGroup(c);
      if (!g) throw new Error('Nessun gruppo con questo codice.');
      await joinGroup(user, c);
      onPick(c, `Sei dentro "${g.name}".`);
    } catch (err) {
      notify(err.message || 'Non riesco a entrare. Riprova.', 'error');
      setBusy(false);
    }
  };

  const create = async (e) => {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2) return notify('Dai un nome al gruppo, almeno 2 caratteri.', 'error');
    setBusy(true);
    try {
      const c = await createGroup(user, n, quorum);
      onPick(c, 'Gruppo creato. Ora invita i colleghi dal Profilo.');
    } catch (err) {
      notify(err.message || 'Non riesco a creare il gruppo.', 'error');
      setBusy(false);
    }
  };

  return (
    <div className="page narrow">
      <header className="page-head">
        <p className="kicker reveal">Ciao {firstName(user) || 'collega'}</p>
        <h1 className="h-section reveal" style={{ '--d': '80ms' }}>Scegli il tuo <span className="serif grad">ufficio</span>.</h1>
        <p className="lead reveal" style={{ '--d': '160ms' }}>Ogni gruppo ha la sua chat, i suoi voti e la sua classifica. Lo crea uno, gli altri entrano col codice.</p>
      </header>

      {list === undefined ? <Spinner label="Cerco i tuoi gruppi..." /> : list.length > 0 && (
        <section className="card spot reveal">
          <h2 className="card-title"><Users aria-hidden="true" />I tuoi gruppi</h2>
          <ul className="list">
            {list.map((g) => (
              <li key={g.id}>
                <button className="row-btn" onClick={() => onPick(g.id)}>
                  <span><b>{g.name}</b><small className="mono">{g.id}</small></span>
                  <ChevronRight aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form className="card spot reveal" style={{ '--d': '240ms' }} onSubmit={join}>
        <h2 className="card-title"><LogIn aria-hidden="true" />Entra con un codice</h2>
        <label className="field-wrap" htmlFor="code">
          <span className="label">Codice o link d'invito</span>
          <input id="code" className="field mono code-field" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABCD2345" autoComplete="off" autoCapitalize="characters" />
        </label>
        <button className="btn btn-primary" disabled={busy}>Entra</button>
      </form>

      <form className="card spot reveal" style={{ '--d': '320ms' }} onSubmit={create}>
        <h2 className="card-title"><Plus aria-hidden="true" />Crea un gruppo</h2>
        <label className="field-wrap" htmlFor="gname">
          <span className="label">Nome</span>
          <input id="gname" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Terzo piano, lato finestre" maxLength={40} />
        </label>
        <QuorumField value={quorum} onChange={setQuorum} />
        <button className="btn btn-ghost" disabled={busy}>Crea il gruppo</button>
      </form>

      <button className="btn-link" onClick={logout}><LogOut aria-hidden="true" />Esci da {user.email}</button>
    </div>
  );
}

export function Join({ user, code, notify, onDone }) {
  const [group, setGroup] = useState();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    findGroup(code).then(setGroup, () => setGroup(null));
  }, [code]);

  const join = async () => {
    setBusy(true);
    try {
      await joinGroup(user, code);
      onDone(code);
      notify(`Sei dentro "${group.name}".`);
    } catch {
      notify('Non riesco a entrare. Riprova.', 'error');
      setBusy(false);
    }
  };

  return (
    <div className="page narrow center">
      {group === undefined ? <Spinner label="Cerco il gruppo..." /> : group === null ? (
        <section className="card spot">
          <h1 className="h-section">Gruppo non trovato.</h1>
          <p className="lead">Il link è sbagliato o il gruppo è stato eliminato. Chiedi un link nuovo a chi ti ha invitato.</p>
          <button className="btn btn-ghost" onClick={() => onDone('')}>Vai ai tuoi gruppi</button>
        </section>
      ) : (
        <section className="card spot">
          <p className="kicker">Ti hanno invitato in</p>
          <h1 className="h-section">{group.name}</h1>
          <p className="lead">Entrando, gli altri del gruppo vedono il tuo nome e la foto del tuo account Google.</p>
          <div className="actions">
            <button className="btn btn-primary" onClick={join} disabled={busy}>Entra nel gruppo</button>
            <button className="btn btn-ghost" onClick={() => onDone('')} disabled={busy}>No, grazie</button>
          </div>
        </section>
      )}
    </div>
  );
}
