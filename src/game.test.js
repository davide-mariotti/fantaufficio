// node src/game.test.js
import assert from 'node:assert/strict';
import { statusFor, applyVote, standings, claimBlock, toVote, newCode, cleanCode } from './game.js';
import { CARDS, CARD } from './cards.js';

const claim = (o = {}) => ({ uid: 'ann', cardId: 'dev_crisi', need: 3, approvals: [], rejections: [], status: 'pending', createdAt: 1000, ...o });

// catalogue
assert.equal(CARDS.length, 47);
assert.equal(new Set(CARDS.map((c) => c.id)).size, 47, 'duplicate card id');
for (const c of CARDS) assert.ok(c.name && c.description && c.challenge && c.points > 0 && ['comune', 'noncomune', 'rara', 'ultrarara'].includes(c.rarity), c.id);

// status
assert.equal(statusFor(2, 0, 3), 'pending');
assert.equal(statusFor(3, 1, 3), 'approved');
assert.equal(statusFor(1, 3, 3), 'rejected');
assert.equal(statusFor(1, 0, 1), 'approved');

// votes
assert.equal(applyVote(claim(), 'ann', true), null, 'no vote on your own capture');
assert.equal(applyVote(claim({ approvals: ['bob'] }), 'bob', false), null, 'no second vote');
assert.equal(applyVote(claim({ status: 'approved' }), 'bob', true), null, 'closed');
assert.deepEqual(applyVote(claim(), 'bob', true), { approvals: ['bob'], rejections: [], status: 'pending' });
assert.deepEqual(applyVote(claim({ approvals: ['bob', 'cat'] }), 'dan', true).status, 'approved');
assert.deepEqual(applyVote(claim({ rejections: ['bob', 'cat'] }), 'dan', false), { approvals: [], rejections: ['bob', 'cat', 'dan'], status: 'rejected' });

// standings: only approved, known cards, each card once
const members = [{ uid: 'ann', name: 'Ann' }, { uid: 'bob', name: 'Bob' }, { uid: 'cat', name: 'Cat' }];
const claims = [
  claim({ status: 'approved', createdAt: 500 }),
  claim({ status: 'approved', createdAt: 900 }), // same card again: counted once, first date kept
  claim({ status: 'approved', cardId: 'ceo_boss' }),
  claim({ status: 'pending', cardId: 'hr_deity' }),
  claim({ status: 'approved', cardId: 'not_a_card' }),
  claim({ uid: 'bob', status: 'approved', cardId: 'ceo_boss' }),
  claim({ uid: 'bob', status: 'approved', cardId: 'dev_crisi' }),
  claim({ uid: 'cat', status: 'rejected', cardId: 'ceo_boss' }),
];
const s = standings(members, claims);
assert.deepEqual(s.map((r) => [r.uid, r.score, r.rank]), [['ann', 110, 1], ['bob', 110, 1], ['cat', 0, 3]]);
assert.equal(s[0].cards.dev_crisi, 500);
assert.equal(CARD.ceo_boss.points + CARD.dev_crisi.points, 110);

// what can be sent, what is waiting
assert.equal(claimBlock(claims, 'ann', 'dev_crisi'), 'Questa carta è già tua.');
assert.match(claimBlock(claims, 'ann', 'hr_deity'), /in votazione/);
assert.equal(claimBlock(claims, 'cat', 'ceo_boss'), null, 'a rejected capture can be sent again');
assert.equal(toVote(claims, 'bob').length, 1);
assert.equal(toVote(claims, 'ann').length, 0);

// codes
const code = newCode();
assert.match(code, /^[A-HJ-NP-Z2-9]{8}$/);
assert.equal(cleanCode(`https://x.io/fantaufficio/?g=${code.toLowerCase()}`), code);
assert.equal(cleanCode('abc'), '');

console.log('game.test.js: ok');
