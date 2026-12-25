/**
 * GRIT Arena — coach-reviewed starting Blueprint foundation.
 * Pure functions: no database writes, network calls, inferred scores, or AI claims.
 * Existing athlete records are inputs, never silently overwritten.
 */
const clean = value => String(value ?? '').trim().replace(/\s+/g, ' ');
const limited = (value, max = 500) => clean(value).slice(0, max);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);

export const STARTING_BLUEPRINT_FIELDS = Object.freeze([
  { key: 'strengths', label: 'What you already do well' },
  { key: 'developmentFocus', label: "What we're building" },
  { key: 'nextTarget', label: 'Next target' },
  { key: 'coachMessage', label: "From your coach" },
]);

/** A coach's free-form directions stay as draft notes unless explicitly reviewed. */
export function parseStartingBlueprintDictation(transcript) {
  const text = limited(transcript, 2500);
  const segments = [
    ['strengths', /(?:strengths?|already (?:does?|do) well)\s*:/i],
    ['developmentFocus', /(?:we(?:'|’)re building|development focus|focus)\s*:/i],
    ['nextTarget', /(?:next target|goal)\s*:/i],
    ['coachMessage', /(?:coach(?:'|’)s message|message)\s*:/i],
  ];
  const markers = segments.flatMap(([key, pattern]) => {
    const match = pattern.exec(text);
    return match ? [{ key, start: match.index, end: match.index + match[0].length }] : [];
  }).sort((a, b) => a.start - b.start);
  const fields = {};
  for (let i = 0; i < markers.length; i++) {
    const marker = markers[i];
    const value = text.slice(marker.end, markers[i + 1]?.start ?? text.length)
      .replace(/^[\s,.;-]+|[\s,.;-]+$/g, '');
    if (value) fields[marker.key] = limited(value);
  }
  return { fields, rawTranscript: text, needsReview: true };
}

/**
 * Build an editable proposal. No fabricated testing, historical progress,
 * diagnoses, completed sessions, or guaranteed performance targets.
 */
export function createStartingBlueprintDraft({ athlete = {}, direction = {}, transcript = '', now = new Date() } = {}) {
  const parsed = parseStartingBlueprintDictation(transcript);
  const values = { ...parsed.fields, ...direction };
  const fields = {};
  for (const { key } of STARTING_BLUEPRINT_FIELDS) {
    fields[key] = limited(values[key]);
  }
  const source = {};
  for (const { key } of STARTING_BLUEPRINT_FIELDS) {
    source[key] = own(direction, key) ? 'coach-entry' : own(parsed.fields, key) ? 'coach-dictation' : 'missing';
  }
  const date = now instanceof Date ? now : new Date(now);
  return {
    schemaVersion: 1,
    type: 'starting-blueprint',
    status: 'draft',
    athleteId: limited(athlete.id, 100) || null,
    athleteName: limited(athlete.display_name || athlete.name, 120),
    sport: limited(athlete.sport || direction.sport, 80),
    createdAt: Number.isFinite(date.getTime()) ? date.toISOString() : null,
    fields,
    provenance: source,
    rawCoachDirection: parsed.rawTranscript,
    missingFields: STARTING_BLUEPRINT_FIELDS.filter(({ key }) => !fields[key]).map(({ key }) => key),
    requiresCoachApproval: true,
  };
}

/** Update only named fields, preserving all other coach-reviewed content. */
export function reviseStartingBlueprintDraft(draft, changes = {}) {
  if (!draft || draft.type !== 'starting-blueprint' || draft.status !== 'draft') {
    throw new Error('Only a starting Blueprint draft can be revised.');
  }
  const fields = { ...draft.fields };
  const provenance = { ...draft.provenance };
  for (const { key } of STARTING_BLUEPRINT_FIELDS) {
    if (!own(changes, key)) continue;
    fields[key] = limited(changes[key]);
    provenance[key] = 'coach-edit';
  }
  return {
    ...draft,
    fields,
    provenance,
    missingFields: STARTING_BLUEPRINT_FIELDS.filter(({ key }) => !fields[key]).map(({ key }) => key),
    requiresCoachApproval: true,
  };
}

/** Approval is an explicit coach action, never triggered by generation. */
export function approveStartingBlueprint(draft, { coachId, approvedAt = new Date() } = {}) {
  if (!draft || draft.type !== 'starting-blueprint' || draft.status !== 'draft') {
    throw new Error('Expected a starting Blueprint draft.');
  }
  if (!clean(coachId)) throw new Error('Coach identity is required.');
  if (!draft.athleteId) throw new Error('Select a roster athlete before approval.');
  if (draft.missingFields.length) throw new Error('Review and complete all required Blueprint fields.');
  const date = approvedAt instanceof Date ? approvedAt : new Date(approvedAt);
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid approval date.');
  return {
    ...draft,
    status: 'approved',
    approvedBy: clean(coachId),
    approvedAt: date.toISOString(),
    requiresCoachApproval: false,
  };
}

/**
 * Session facts accumulate separately from the immutable starting point.
 * Only explicitly supplied measurements are accepted; no score is inferred.
 */
export function appendVerifiedSession(history = [], session = {}) {
  if (!clean(session.id) || !clean(session.athleteId) || !clean(session.completedAt)) {
    throw new Error('Completed session ID, athlete ID and timestamp are required.');
  }
  if (history.some(item => item.id === session.id)) return [...history];
  const observations = Array.isArray(session.observations)
    ? session.observations.map(item => limited(item)).filter(Boolean)
    : [];
  const measurements = Array.isArray(session.measurements)
    ? session.measurements.filter(m => Number.isFinite(Number(m.value)) && clean(m.unit) && clean(m.name))
      .map(m => ({ name: limited(m.name, 120), value: Number(m.value), unit: limited(m.unit, 40) }))
    : [];
  return [...history, {
    id: clean(session.id),
    athleteId: clean(session.athleteId),
    completedAt: clean(session.completedAt),
    observations,
    measurements,
    coachReviewed: session.coachReviewed === true,
  }];
}
