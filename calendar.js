function loadGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error('Could not load Google sign-in.')); };
    document.head.append(script);
  });
}

export async function calendarConnect(clientId, calendarId) {
  await loadGoogle();
  const token = await new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/calendar.events.readonly',
      callback: response => response.access_token ? resolve(response.access_token) : reject(new Error('Calendar access was declined or unavailable.')),
      error_callback: () => reject(new Error('Google sign-in did not complete. Check pop-up permissions.')),
    });
    client.requestAccessToken();
  });
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const query = new URLSearchParams({
    timeMin: start.toISOString(), timeMax: end.toISOString(), singleEvents: 'true',
    orderBy: 'startTime', maxResults: '100', fields: 'items(summary,description,start),nextPageToken',
  });
  const events = [];
  do {
    const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/' +
      encodeURIComponent(calendarId) + '/events?' + query, {
      headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
    });
    if (!response.ok) throw new Error('Google Calendar could not be read. Check Calendar API setup and calendar access.');
    const result = await response.json();
    events.push(...result.items || []);
    if (!result.nextPageToken) return individualAppointments(events);
    query.set('pageToken', result.nextPageToken);
  } while (true);
}

export function individualAppointments(events) {
  const groups = new Map();
  for (const event of events) {
    const title = event.summary?.trim();
    const description = event.description || '';
    const when = event.start?.dateTime;
    if (!title || !when || !/\bGRIT\b/i.test(description) ||
        /\b(team|open gym|group|class|camp|clinic|evaluation day|tryouts?|cancelled)\b/i.test(title)) continue;
    const name = title.replace(/\s*[-–|:]?\s*\bGRIT\b(?:\s+(?:athlete|training|session))?/gi,' ')
      .replace(/\s+/g,' ').replace(/^[-–|:\s]+|[-–|:\s]+$/g,'');
    if (name.split(/\s+/).length < 2 || /[&+/,]/.test(name)) continue;
    const marker = description.search(/\bGRIT\b/i);
    const next = description.slice(marker).replace(/<\/?(?:div|p)\b[^>]*>|<br\s*\/?>/gi,'\n')
      .split(/\r?\n/).map(part => part.trim()).filter(Boolean);
    const notesLine = next.find(line => /\bGRIT\s+Progress\s+Notes\b/i.test(line)) || next[1];
    const documentId = notesLine?.match(/https:\/\/docs\.google\.com\/document\/d\/([\w-]+)(?=[/?\s"'<>]|$)/)?.[1];
    const doc = documentId ? 'https://docs.google.com/document/d/' + documentId + '/edit' : '';
    const normalized = name.toLowerCase();
    if (!groups.has(normalized)) groups.set(normalized, { name, appointments:[], doc });
    const group = groups.get(normalized);
    if (!group.doc && doc) group.doc = doc;
    if (!group.appointments.includes(when)) group.appointments.push(when);
  }
  return [...groups.values()].sort((a,b) => a.appointments[0].localeCompare(b.appointments[0]));
}
