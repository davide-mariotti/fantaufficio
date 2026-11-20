// Game rules without Firebase or DOM, so `npm test` can check them. firestore.rules enforces the same ones.
import { CARD } from './cards.js';

export const QUORUM = { min: 1, max: 10, default: 3 };

// A capture closes when the yes or the no reach the group's quorum, copied on the capture as `need`.
export const statusFor = (yes, no, need) => (yes >= need ? 'approved' : no >= need ? 'rejected' : 'pending');

// One vote per person, never on your own capture, never after it closed. Returns the fields to write, or null.
export function applyVote(claim, uid, approve) {
  if (claim.status !== 'pending' || claim.uid === uid) return null;
  if (claim.approvals.includes(uid) || claim.rejections.includes(uid)) return null;
  const approvals = approve ? [...claim.approvals, uid] : claim.approvals;
  const rejections = approve ? claim.rejections : [...claim.rejections, uid];
  return { approvals, rejections, status: statusFor(approvals.length, rejections.length, claim.need) };
}

export const millis = (t) => (typeof t === 'number' ? t : t?.toMillis?.() ?? Date.now());

// Scores are never stored: each player's cards are the approved captures of known cards, first one wins.
export function standings(members, claims) {
  const won = {};
  for (const c of claims) {
    if (c.status !== 'approved' || !CARD[c.cardId]) continue;
    const mine = (won[c.uid] ??= {});
    const t = millis(c.createdAt);
    if (!(c.cardId in mine) || t < mine[c.cardId]) mine[c.cardId] = t;
  }
  const rows = members
    .map((m) => {
      const cards = won[m.uid] || {};
      const ids = Object.keys(cards);
      return { ...m, cards, count: ids.length, score: ids.reduce((s, id) => s + CARD[id].points, 0) };
    })
    .sort((a, b) => b.score - a.score || b.count - a.count || a.name.localeCompare(b.name, 'it'));
  // same score, same place
  return rows.map((r) => ({ ...r, rank: rows.findIndex((x) => x.score === r.score) + 1 }));
}

// Why `uid` can't send a capture for `cardId` right now, or null if they can.
export function claimBlock(claims, uid, cardId) {
  const mine = claims.filter((c) => c.uid === uid && c.cardId === cardId);
  if (mine.some((c) => c.status === 'approved')) return 'Questa carta è già tua.';
  if (mine.some((c) => c.status === 'pending')) return 'Hai già una cattura in votazione per questa carta.';
  return null;
}

// Captures waiting for this person's vote.
export const toVote = (claims, uid) =>
  claims.filter((c) => c.status === 'pending' && c.uid !== uid && !c.approvals.includes(uid) && !c.rejections.includes(uid));

// Invite code = group id. No 0/O/1/I, so it can be read out loud. 32^8 combinations, and groups can't be listed.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newCode(length = 8) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % 32]).join('');
}
// Accepts the bare code or the whole invite link (?g=CODE).
export const cleanCode = (text) => {
  const s = String(text).trim();
  const raw = (s.match(/[?&]g=([^&#\s]+)/) || [, s])[1].toUpperCase().replace(/[\s-]/g, '');
  return /^[A-HJ-NP-Z2-9]{8}$/.test(raw) ? raw : '';
};
