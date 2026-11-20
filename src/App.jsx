import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, MessageCircle, Trophy, User, CircleHelp } from 'lucide-react';
import { watchUser, watchGroup, refreshMember } from './firebase.js';
import { standings, toVote, cleanCode } from './game.js';
import { CARD } from './cards.js';
import Login from './components/Login.jsx';
import { Groups, Join } from './components/Groups.jsx';
import Album from './components/Album.jsx';
import CardSheet from './components/CardSheet.jsx';
import Chat from './components/Chat.jsx';
import Standings from './components/Standings.jsx';
import Profile from './components/Profile.jsx';
import Rules from './components/Rules.jsx';
import { Points, Spinner, store, NOTIFY_KEY } from './components/ui.jsx';

const GROUP_KEY = 'fu.group';
const RULES_KEY = 'fu.rules';

function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef();
  const notify = useCallback((text, kind = 'info') => {
    clearTimeout(timer.current);
    setToast({ text, kind, key: Date.now() });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);
  const view = toast && <Toast key={toast.key} text={toast.text} kind={toast.kind} />;
  return [notify, view];
}

// A popover sits in the top layer, so the toast stays visible above an open dialog.
function Toast({ text, kind }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showPopover?.(); }, []);
  return <div ref={ref} popover="manual" className={`toast toast-${kind}`} role="status">{text}</div>;
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [gid, setGid] = useState(() => store.get(GROUP_KEY));
  const [invite, setInvite] = useState(() => cleanCode(location.search));
  const [notify, toast] = useToast();

  useEffect(() => watchUser(setUser), []);

  const pick = useCallback((code, message) => {
    store.set(GROUP_KEY, code);
    setGid(code);
    if (message) notify(message);
  }, [notify]);

  const exit = useCallback((message) => pick('', message), [pick]);

  const closeInvite = (code) => {
    const url = new URL(location.href);
    url.searchParams.delete('g');
    history.replaceState(null, '', url);
    setInvite('');
    if (code) pick(code);
  };

  let screen;
  if (user === undefined) screen = <div className="splash"><Spinner label="Apro l'ufficio..." /></div>;
  else if (!user) screen = <Login invited={!!invite} notify={notify} />;
  else if (invite) screen = <Join user={user} code={invite} notify={notify} onDone={closeInvite} />;
  else if (!gid) screen = <Groups user={user} notify={notify} onPick={pick} />;
  else screen = <Game key={gid} user={user} gid={gid} notify={notify} onExit={exit} />;

  return <>{screen}{toast}</>;
}

const TABS = [
  { id: 'album', label: 'Album', Icon: LayoutGrid },
  { id: 'chat', label: 'Chat', Icon: MessageCircle },
  { id: 'standings', label: 'Classifica', Icon: Trophy },
  { id: 'profile', label: 'Profilo', Icon: User },
];

function Game({ user, gid, notify, onExit }) {
  const [group, setGroup] = useState();
  const [members, setMembers] = useState();
  const [me, setMe] = useState();
  const [claims, setClaims] = useState();
  const [messages, setMessages] = useState();
  const [tab, setTab] = useState('album');
  const [player, setPlayer] = useState(null); // someone else's profile, opened from the standings
  const [cardId, setCardId] = useState(null);
  const [showRules, setShowRules] = useState(() => !store.get(RULES_KEY));
  const seen = useRef(null); // ids of the captures already known, for notifications
  const leaving = useRef(false); // while you leave, losing access is expected

  useEffect(() => watchGroup(gid, user.uid, {
    group: setGroup, members: setMembers, me: setMe, claims: setClaims, messages: setMessages,
    error: (e) => {
      if (leaving.current) return;
      console.error(e);
      onExit(e.code === 'permission-denied' ? 'Non fai più parte di quel gruppo.' : 'Il gruppo non risponde. Riprova tra poco.');
    },
  }), [gid, user.uid, onExit]);

  // removed by the owner, group deleted, or opened from an old link
  useEffect(() => {
    if (!leaving.current && (me === null || group === null)) onExit('Non fai più parte di quel gruppo.');
  }, [me, group, onExit]);

  const leave = async (action, message) => {
    leaving.current = true;
    try {
      await action();
      onExit(message);
    } catch (e) {
      console.error(e);
      leaving.current = false;
      notify('Non ci sono riuscito. Riprova.', 'error');
    }
  };

  useEffect(() => {
    if (me) refreshMember(user, gid, me).catch(() => {});
  }, [me, user, gid]);

  // A system notification for new captures to vote, when the app is open but in the background.
  useEffect(() => {
    if (!claims) return;
    const fresh = claims.filter((c) => seen.current && !seen.current.has(c.id) && c.status === 'pending' && c.uid !== user.uid);
    seen.current = new Set(claims.map((c) => c.id));
    if (!fresh.length || !document.hidden || store.get(NOTIFY_KEY) !== 'on' || window.Notification?.permission !== 'granted') return;
    const who = (uid) => members?.find((m) => m.uid === uid)?.name || 'Qualcuno';
    navigator.serviceWorker?.ready.then((reg) => fresh.forEach((c) => reg.showNotification('Nuova cattura da votare', {
      body: `${who(c.uid)}: ${CARD[c.cardId]?.name || 'una carta'}`,
      icon: import.meta.env.BASE_URL + 'icon-192.png',
      tag: c.id,
    })));
  }, [claims, members, user.uid]);

  const table = useMemo(
    () => (members && claims ? standings(members.map((m) => ({ ...m, uid: m.id, name: m.name || 'Senza nome' })), claims) : []),
    [members, claims],
  );

  if (!group || !members || !me || !claims || !messages) return <div className="splash"><Spinner label="Entro nel gruppo..." /></div>;

  const mine = table.find((r) => r.uid === user.uid) || { cards: {}, score: 0, count: 0, rank: table.length };
  const waiting = toVote(claims, user.uid);
  const pendingCards = new Set(claims.filter((c) => c.uid === user.uid && c.status === 'pending').map((c) => c.cardId));
  const isOwner = group.ownerId === user.uid;
  const ctx = { user, gid, group, members: table, claims, messages, notify, isOwner };

  const go = (id) => { setTab(id); setPlayer(null); window.scrollTo(0, 0); };
  const closeRules = () => { store.set(RULES_KEY, '1'); setShowRules(false); };

  return (
    <div className={`app tab-${tab}`}>
      <header className="topbar">
        <div className="topbar-title">
          <span className="brand">fanta ufficio<span className="dot">.</span></span>
          <span className="group-name">{group.name}</span>
        </div>
        <div className="topbar-actions">
          <Points value={mine.score} className="chip" />
          <button className="icon-btn" onClick={() => setShowRules(true)} aria-label="Come si gioca"><CircleHelp /></button>
        </div>
      </header>

      <main className="main">
        {tab === 'album' && <Album owned={mine.cards} pending={pendingCards} onOpen={setCardId} />}
        {tab === 'chat' && <Chat {...ctx} waiting={waiting} onOpenCard={setCardId} />}
        {tab === 'standings' && <Standings {...ctx} onOpen={(uid) => { setPlayer(uid === user.uid ? null : uid); setTab('profile'); window.scrollTo(0, 0); }} />}
        {tab === 'profile' && (
          <Profile
            {...ctx}
            player={(player && table.find((r) => r.uid === player)) || mine}
            self={!player || player === user.uid}
            onBack={player ? () => go('standings') : null}
            onOpenCard={setCardId}
            onRules={() => setShowRules(true)}
            onExit={onExit}
            onLeave={leave}
          />
        )}
      </main>

      <nav className="tabbar" aria-label="Sezioni">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className="tab" aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
            <Icon aria-hidden="true" />
            <span>{label}</span>
            {id === 'chat' && waiting.length > 0 && <b className="badge" aria-label={`${waiting.length} da votare`}>{waiting.length}</b>}
          </button>
        ))}
      </nav>

      {cardId && (
        <CardSheet
          card={CARD[cardId]}
          {...ctx}
          owned={mine.cards[cardId]}
          onClose={() => setCardId(null)}
          onSent={() => { setCardId(null); go('chat'); }}
        />
      )}
      {showRules && <Rules quorum={group.quorum} onClose={closeRules} />}
    </div>
  );
}
