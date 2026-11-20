// Everything that talks to Firebase. Layout (see firestore.rules):
// users/{uid}                      { groups: [code] }            only you
// groups/{code}                    { name, ownerId, quorum, createdAt }
//   members/{uid}                  { name, photo, joinedAt }    name and photo of the Google account
//   messages/{id}                  { uid, text, createdAt }
//   claims/{id}                    { uid, cardId, need, approvals, rejections, status, createdAt }
//   photos/{id}                    { uid, data }                 same id as the claim, JPEG data URL
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, connectAuthEmulator, signInWithCredential } from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  doc, collection, getDoc, getDocFromCache, getDocs, addDoc, updateDoc, deleteDoc, writeBatch, runTransaction,
  onSnapshot, query, where, orderBy, limit, serverTimestamp, arrayUnion, arrayRemove,
} from 'firebase/firestore';
import { applyVote, newCode } from './game.js';

// Web config: public by design, access is decided by firestore.rules.
const app = initializeApp({
  apiKey: 'AIzaSyCSwZzf83cQeneO7vjKJlCLWHfpW-hrkhs',
  authDomain: 'fantaufficio-dm.firebaseapp.com',
  projectId: 'fantaufficio-dm',
  storageBucket: 'fantaufficio-dm.firebasestorage.app',
  messagingSenderId: '1066218049223',
  appId: '1:1066218049223:web:c47864e551808223d778e2',
});
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

// npm run dev + ?emu: local emulators (firebase emulators:start), and devLogin('Name') in the console.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('emu')) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  window.devLogin = (name) => signInWithCredential(auth, GoogleAuthProvider.credential(
    JSON.stringify({ sub: name.toLowerCase(), email: `${name.toLowerCase()}@example.com`, email_verified: true, name }),
  ));
}

export const watchUser = (cb) => onAuthStateChanged(auth, cb);
export const login = () => signInWithPopup(auth, new GoogleAuthProvider());
export const logout = () => signOut(auth);

const userRef = (uid) => doc(db, 'users', uid);
const groupRef = (gid) => doc(db, 'groups', gid);
const sub = (gid, name) => collection(db, 'groups', gid, name);
const asList = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
// the rules check these against the Google account
const memberData = (user) => ({ name: user.displayName || '', photo: user.photoURL || '', joinedAt: serverTimestamp() });

// ── groups ──
export async function findGroup(code) {
  const snap = await getDoc(groupRef(code));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

// Groups in users/{uid} that still exist and still have you inside.
export async function myGroups(uid) {
  const snap = await getDoc(userRef(uid));
  const ids = snap.exists() ? snap.data().groups : [];
  const found = await Promise.all(ids.map(async (id) => {
    try {
      const [g, m] = await Promise.all([getDoc(groupRef(id)), getDoc(doc(db, 'groups', id, 'members', uid))]);
      return g.exists() && m.exists() ? { id, ...g.data() } : null;
    } catch {
      return null;
    }
  }));
  return found.filter(Boolean);
}

export async function createGroup(user, name, quorum) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = newCode();
    const b = writeBatch(db);
    b.set(groupRef(code), { name, ownerId: user.uid, quorum, createdAt: serverTimestamp() });
    b.set(doc(db, 'groups', code, 'members', user.uid), memberData(user));
    b.set(userRef(user.uid), { groups: arrayUnion(code) }, { merge: true });
    try {
      await b.commit();
      return code;
    } catch (e) {
      if (e.code !== 'permission-denied') throw e; // taken code: try another one
    }
  }
  throw new Error('Non riesco a creare il gruppo. Riprova.');
}

// Opening an invite twice must not fail: if you are already inside, only your list is updated.
export async function joinGroup(user, code) {
  const ref = doc(db, 'groups', code, 'members', user.uid);
  const inside = await getDoc(ref).then((s) => s.exists(), () => false);
  const b = writeBatch(db);
  if (!inside) b.set(ref, memberData(user));
  b.set(userRef(user.uid), { groups: arrayUnion(code) }, { merge: true });
  await b.commit();
}

// Keeps name and photo in step with the Google account.
export async function refreshMember(user, gid, member) {
  const fresh = memberData(user);
  if (member && (member.name !== fresh.name || member.photo !== fresh.photo))
    await updateDoc(doc(db, 'groups', gid, 'members', user.uid), { name: fresh.name, photo: fresh.photo });
}

export const updateGroup = (gid, fields) => updateDoc(groupRef(gid), fields);
export const removeMember = (gid, uid) => deleteDoc(doc(db, 'groups', gid, 'members', uid));

async function deleteAll(refs) {
  for (let i = 0; i < refs.length; i += 400) {
    const b = writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => b.delete(r));
    await b.commit();
  }
}

// Leaving takes your captures, photos and messages with you.
export async function leaveGroup(uid, gid) {
  const mine = await Promise.all(['claims', 'photos', 'messages'].map((c) => getDocs(query(sub(gid, c), where('uid', '==', uid)))));
  await deleteAll(mine.flatMap((s) => s.docs.map((d) => d.ref)));
  const b = writeBatch(db);
  b.delete(doc(db, 'groups', gid, 'members', uid));
  b.set(userRef(uid), { groups: arrayRemove(gid) }, { merge: true });
  await b.commit();
}

// Owner only: everything in the group, then the group. The others drop it from their list on their own.
export async function deleteGroup(uid, gid) {
  const all = await Promise.all(['messages', 'claims', 'photos', 'members'].map((c) => getDocs(sub(gid, c))));
  await deleteAll(all.flatMap((s) => s.docs.map((d) => d.ref)).filter((r) => r.path !== `groups/${gid}/members/${uid}`));
  const b = writeBatch(db);
  b.delete(doc(db, 'groups', gid, 'members', uid));
  b.delete(groupRef(gid));
  b.set(userRef(uid), { groups: arrayRemove(gid) }, { merge: true });
  await b.commit();
}

// ── live data of the current group ──
export function watchGroup(gid, uid, on) {
  const offs = [
    onSnapshot(groupRef(gid), (s) => on.group(s.exists() ? { id: s.id, ...s.data() } : null), on.error),
    onSnapshot(sub(gid, 'members'), (s) => on.members(asList(s)), on.error),
    onSnapshot(doc(db, 'groups', gid, 'members', uid), (s) => on.me(s.exists() ? s.data() : null), on.error),
    onSnapshot(query(sub(gid, 'claims'), orderBy('createdAt')), (s) => on.claims(asList(s)), on.error),
    onSnapshot(query(sub(gid, 'messages'), orderBy('createdAt', 'desc'), limit(150)), (s) => on.messages(asList(s).reverse()), on.error),
  ];
  return () => offs.forEach((off) => off());
}

// ── chat and captures ──
export const sendMessage = (uid, gid, text) => addDoc(sub(gid, 'messages'), { uid, text, createdAt: serverTimestamp() });
export const deleteMessage = (gid, id) => deleteDoc(doc(db, 'groups', gid, 'messages', id));

export async function sendClaim(uid, gid, cardId, need, data) {
  const ref = doc(sub(gid, 'claims'));
  const b = writeBatch(db);
  b.set(doc(db, 'groups', gid, 'photos', ref.id), { uid, data });
  b.set(ref, { uid, cardId, need, approvals: [], rejections: [], status: 'pending', createdAt: serverTimestamp() });
  await b.commit();
}

export async function deleteClaim(gid, id) {
  const b = writeBatch(db);
  b.delete(doc(db, 'groups', gid, 'claims', id));
  b.delete(doc(db, 'groups', gid, 'photos', id));
  await b.commit();
}

// In a transaction: two people voting at once both count.
export const vote = (gid, id, uid, approve) => runTransaction(db, async (tx) => {
  const ref = doc(db, 'groups', gid, 'claims', id);
  const snap = await tx.get(ref);
  const next = snap.exists() && applyVote(snap.data(), uid, approve);
  if (!next) return false;
  tx.update(ref, next);
  return true;
});

// Photos never change: the local cache is enough once they have been seen.
const photos = new Map();
export function loadPhoto(gid, id) {
  if (!photos.has(id)) {
    const ref = doc(db, 'groups', gid, 'photos', id);
    photos.set(id, getDocFromCache(ref).catch(() => getDoc(ref)).then((s) => s.data()?.data || null)
      .catch((e) => { photos.delete(id); throw e; }));
  }
  return photos.get(id);
}
