import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseStartingBlueprintDictation, createStartingBlueprintDraft,
  reviseStartingBlueprintDraft, approveStartingBlueprint, appendVerifiedSession,
} from './intelligence.js';

test('dictation becomes reviewable fields, not an approved blueprint', () => {
  const parsed = parseStartingBlueprintDictation("Strengths: strong first step. Focus: single-leg stability. Next target: broad jump. Coach's message: keep being you.");
  assert.match(parsed.fields.strengths, /strong first step/);
  assert.match(parsed.fields.developmentFocus, /single-leg stability/);
  assert.equal(parsed.needsReview, true);
});

test('missing information is not invented', () => {
  const draft = createStartingBlueprintDraft({ athlete: { id: 'athlete-1', display_name: 'Athlete' }, direction: { strengths: 'Strong effort' } });
  assert.equal(draft.status, 'draft');
  assert.equal(draft.fields.nextTarget, '');
  assert.ok(draft.missingFields.includes('nextTarget'));
  assert.throws(() => approveStartingBlueprint(draft, { coachId: 'coach-1' }), /complete/);
});

test('coach edits only the requested field and explicitly approves', () => {
  const draft = createStartingBlueprintDraft({ athlete: { id: 'athlete-1' }, direction: {
    strengths: 'Speed', developmentFocus: 'Control', nextTarget: 'Better landing', coachMessage: 'Keep going',
  } });
  const revised = reviseStartingBlueprintDraft(draft, { nextTarget: 'Consistent landing' });
  assert.equal(revised.fields.strengths, 'Speed');
  assert.equal(revised.fields.nextTarget, 'Consistent landing');
  assert.equal(draft.fields.nextTarget, 'Better landing');
  const approved = approveStartingBlueprint(revised, { coachId: 'coach-1' });
  assert.equal(approved.status, 'approved');
  assert.equal(approved.approvedBy, 'coach-1');
});

test('session facts append once without fabricating measurements', () => {
  const session = { id: 's1', athleteId: 'a1', completedAt: '2026-12-25T12:00:00Z',
    observations: ['Controlled landing'], measurements: [{ name: 'Broad jump', value: 68, unit: 'in' }, { name: 'Bad', value: 'not measured', unit: 'in' }] };
  const history = appendVerifiedSession([], session);
  assert.equal(history.length, 1);
  assert.equal(history[0].measurements.length, 1);
  assert.equal(appendVerifiedSession(history, session).length, 1);
});
