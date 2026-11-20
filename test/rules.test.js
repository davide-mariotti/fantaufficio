// firestore.rules on the Firestore emulator. In test/: npm install, then npm test (Java 11+).
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch, serverTimestamp } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

const env = await initializeTestEnvironment({
  projectId: 'demo-fantaufficio',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
});
const NAMES = { ann: 'Ann', bob: 'Bob', cat: 'Cat', dan: 'Dan', eve: 'Eve' };
const as = (uid) => env.authenticatedContext(uid, { name: NAMES[uid] }).firestore();
const anon = env.unauthenticatedContext().firestore();
let ok = 0;
const check = async (name, p) => {
  try { await p; ok++; } catch (e) { console.error('FAIL:', name); throw e; }
};

const G = 'ABCD2345';
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
const member = (uid) => ({ name: NAMES[uid], photo: '', joinedAt: serverTimestamp() });
const group = (owner, extra = {}) => ({ name: 'Ufficio', ownerId: owner, quorum: 2, createdAt: serverTimestamp(), ...extra });
const claim = (uid, extra = {}) => ({ uid, cardId: 'dev_crisi', need: 2, approvals: [], rejections: [], status: 'pending', createdAt: serverTimestamp(), ...extra });

// ── groups ──
const create = (uid, gid, g, m = member(uid)) => {
  const db = as(uid), b = writeBatch(db);
  b.set(doc(db, 'groups', gid), g);
  b.set(doc(db, 'groups', gid, 'members', uid), m);
  b.set(doc(db, 'users', uid), { groups: [gid] });
  return b.commit();
};
await check('create a group with yourself inside', assertSucceeds(create('ann', G, group('ann'))));
await check('create a group for someone else', assertFails(create('eve', 'EFGH2345', group('ann'))));
await check('create a group with a bad code', assertFails(create('eve', 'abcd1234', group('eve'))));
await check('create a group with quorum 0', assertFails(create('eve', 'EFGH2346', group('eve', { quorum: 0 }))));
await check('create a group with quorum 11', assertFails(create('eve', 'EFGH2347', group('eve', { quorum: 11 }))));
await check('create a group with extra fields', assertFails(create('eve', 'EFGH2348', group('eve', { admin: true }))));
await check('create a group with an old date', assertFails(create('eve', 'EFGH2349', group('eve', { createdAt: 5 }))));
await check('take over an existing group', assertFails(create('eve', G, group('eve'))));
await check('read a group by its code', assertSucceeds(getDoc(doc(as('eve'), 'groups', G))));
await check('read a group signed out', assertFails(getDoc(doc(anon, 'groups', G))));
await check('list all groups', assertFails(getDocs(collection(as('eve'), 'groups'))));

// ── joining ──
const join = (uid, m = member(uid), gid = G) => {
  const db = as(uid), b = writeBatch(db);
  b.set(doc(db, 'groups', gid, 'members', uid), m);
  b.set(doc(db, 'users', uid), { groups: [gid] });
  return b.commit();
};
await check('join as someone else (name)', assertFails(join('bob', { ...member('bob'), name: 'Ann' })));
await check('join with a fake photo', assertFails(join('bob', { ...member('bob'), photo: 'https://x/y.png' })));
await check('join a group that does not exist', assertFails(join('bob', member('bob'), 'ZZZZ2345')));
await check('add someone else to the group', assertFails(setDoc(doc(as('bob'), 'groups', G, 'members', 'cat'), member('cat'))));
await check('join', assertSucceeds(join('bob')));
await check('join (cat)', assertSucceeds(join('cat')));
await check('join (dan)', assertSucceeds(join('dan')));
await check('members read the members', assertSucceeds(getDocs(collection(as('bob'), 'groups', G, 'members'))));
await check('strangers read the members', assertFails(getDocs(collection(as('eve'), 'groups', G, 'members'))));
await check('rename yourself into someone else', assertFails(updateDoc(doc(as('bob'), 'groups', G, 'members', 'bob'), { name: 'Ann' })));

// ── users ──
await check('read your own groups', assertSucceeds(getDoc(doc(as('bob'), 'users', 'bob'))));
await check("read someone else's groups", assertFails(getDoc(doc(as('eve'), 'users', 'bob'))));
await check("write someone else's groups", assertFails(setDoc(doc(as('eve'), 'users', 'bob'), { groups: [] })));

// ── group settings ──
await check('member changes the quorum', assertFails(updateDoc(doc(as('bob'), 'groups', G), { quorum: 1 })));
await check('owner hands the group to someone', assertFails(updateDoc(doc(as('ann'), 'groups', G), { ownerId: 'bob' })));
await check('owner changes the quorum', assertSucceeds(updateDoc(doc(as('ann'), 'groups', G), { quorum: 2, name: 'Il nostro ufficio' })));

// ── chat ──
const msg = (uid, extra = {}) => ({ uid, text: 'ciao', createdAt: serverTimestamp(), ...extra });
await check('member writes', assertSucceeds(setDoc(doc(as('bob'), 'groups', G, 'messages', 'm1'), msg('bob'))));
await check('stranger writes', assertFails(setDoc(doc(as('eve'), 'groups', G, 'messages', 'm2'), msg('eve'))));
await check('write as someone else', assertFails(setDoc(doc(as('bob'), 'groups', G, 'messages', 'm3'), msg('cat'))));
await check('write 501 characters', assertFails(setDoc(doc(as('bob'), 'groups', G, 'messages', 'm4'), msg('bob', { text: 'x'.repeat(501) }))));
await check('backdate a message', assertFails(setDoc(doc(as('bob'), 'groups', G, 'messages', 'm5'), msg('bob', { createdAt: 1 }))));
await check('stranger reads the chat', assertFails(getDocs(collection(as('eve'), 'groups', G, 'messages'))));
await check("delete someone else's message", assertFails(deleteDoc(doc(as('cat'), 'groups', G, 'messages', 'm1'))));
await check('owner deletes a message', assertSucceeds(deleteDoc(doc(as('ann'), 'groups', G, 'messages', 'm1'))));

// ── captures ──
const send = (uid, cid, c = claim(uid), photo = { uid, data: JPEG }) => {
  const db = as(uid), b = writeBatch(db);
  if (photo) b.set(doc(db, 'groups', G, 'photos', cid), photo);
  b.set(doc(db, 'groups', G, 'claims', cid), c);
  return b.commit();
};
await check('send a capture', assertSucceeds(send('ann', 'c1')));
await check('send a capture without photo', assertFails(send('ann', 'c2', claim('ann'), null)));
await check('send a capture with a lower quorum', assertFails(send('ann', 'c3', claim('ann', { need: 1 }))));
await check('send a capture already voted', assertFails(send('ann', 'c4', claim('ann', { approvals: ['bob', 'cat'] }))));
await check('send a capture already approved', assertFails(send('ann', 'c5', claim('ann', { status: 'approved' }))));
await check('send a capture for someone else', assertFails(send('ann', 'c6', claim('bob'))));
await check('send a photo that is not a JPEG', assertFails(send('ann', 'c7', claim('ann'), { uid: 'ann', data: 'data:image/svg+xml;base64,PHN2Zz4=' })));
await check('send a photo too big', assertFails(send('ann', 'c8', claim('ann'), { uid: 'ann', data: JPEG + 'A'.repeat(700000) })));
await check('send a 300 KB photo', assertSucceeds(send('bob', 'c9', claim('bob'), { uid: 'bob', data: JPEG + 'A'.repeat(300000) })));
await check('stranger sends a capture', assertFails(send('eve', 'c10', claim('eve'))));
await check('stranger reads the captures', assertFails(getDocs(collection(as('eve'), 'groups', G, 'claims'))));
await check('stranger reads a photo', assertFails(getDoc(doc(as('eve'), 'groups', G, 'photos', 'c1'))));
await check('member reads a photo', assertSucceeds(getDoc(doc(as('cat'), 'groups', G, 'photos', 'c1'))));
await check('query your own captures', assertSucceeds(getDocs(query(collection(as('ann'), 'groups', G, 'claims'), where('uid', '==', 'ann')))));

// ── votes (quorum 2) ──
const c1 = doc(as('ann'), 'groups', G, 'claims', 'c1');
const vote = (uid, fields) => updateDoc(doc(as(uid), 'groups', G, 'claims', 'c1'), fields);
await check('vote for your own capture', assertFails(vote('ann', { approvals: ['ann'] })));
await check('vote twice in one go', assertFails(vote('bob', { approvals: ['bob', 'bob'] })));
await check('vote for someone else', assertFails(vote('bob', { approvals: ['cat'] })));
await check('approve and close early', assertFails(vote('bob', { approvals: ['bob'], status: 'approved' })));
await check('change the card while voting', assertFails(vote('bob', { approvals: ['bob'], cardId: 'ceo_boss' })));
await check('stranger votes', assertFails(vote('eve', { approvals: ['eve'] })));
await check('vote yes', assertSucceeds(vote('bob', { approvals: ['bob'] })));
await check('vote again, the other way', assertFails(vote('bob', { approvals: [], rejections: ['bob'] })));
await check('vote again, same way', assertFails(vote('bob', { approvals: ['bob', 'bob'] })));
await check('remove a vote', assertFails(vote('cat', { approvals: [] })));
await check('vote no', assertSucceeds(vote('cat', { rejections: ['cat'] })));
await check('reach the quorum but leave it open', assertFails(vote('dan', { approvals: ['bob', 'dan'] })));
await check('reach the quorum and approve', assertSucceeds(vote('dan', { approvals: ['bob', 'dan'], status: 'approved' })));
await check('vote after it closed', assertFails(updateDoc(doc(as('eve'), 'groups', G, 'claims', 'c1'), { rejections: ['cat', 'eve'] })));
await check('reopen it', assertFails(updateDoc(c1, { status: 'pending' })));
await check('reject when the no reach the quorum', assertSucceeds((async () => {
  await updateDoc(doc(as('ann'), 'groups', G, 'claims', 'c9'), { rejections: ['ann'] });
  await updateDoc(doc(as('cat'), 'groups', G, 'claims', 'c9'), { rejections: ['ann', 'cat'], status: 'rejected' });
})()));

// ── deleting ──
await check("member deletes someone else's capture", assertFails(deleteDoc(doc(as('cat'), 'groups', G, 'claims', 'c9'))));
await check('delete your own capture', assertSucceeds(deleteDoc(doc(as('bob'), 'groups', G, 'claims', 'c9'))));
await check('owner deletes a capture', assertSucceeds(deleteDoc(doc(as('ann'), 'groups', G, 'photos', 'c9'))));
await check('member removes someone', assertFails(deleteDoc(doc(as('bob'), 'groups', G, 'members', 'cat'))));
await check('owner removes someone', assertSucceeds(deleteDoc(doc(as('ann'), 'groups', G, 'members', 'cat'))));
await check('removed member reads the chat', assertFails(getDocs(collection(as('cat'), 'groups', G, 'messages'))));
await check('leave', assertSucceeds(deleteDoc(doc(as('dan'), 'groups', G, 'members', 'dan'))));
// deleting a group goes by batches of 400: the rules' lookups on the same documents must not hit the limit
await env.withSecurityRulesDisabled(async (ctx) => {
  for (let i = 0; i < 60; i++) await setDoc(doc(ctx.firestore(), 'groups', G, 'messages', `bulk${i}`), { uid: 'bob', text: 'x', createdAt: 1 });
});
await check('owner deletes 60 messages in one batch', assertSucceeds((() => {
  const db = as('ann'), b = writeBatch(db);
  for (let i = 0; i < 60; i++) b.delete(doc(db, 'groups', G, 'messages', `bulk${i}`));
  return b.commit();
})()));
await check('member deletes the group', assertFails(deleteDoc(doc(as('bob'), 'groups', G))));
await check('owner deletes the group', assertSucceeds(deleteDoc(doc(as('ann'), 'groups', G))));

await env.cleanup();
console.log(`rules.test.js: ${ok} ok`);
