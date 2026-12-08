const zone = 'America/Detroit';
const sortable = new Intl.DateTimeFormat('en-CA', {
  timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});
const readable = new Intl.DateTimeFormat('en-US', {
  timeZone:zone, weekday:'long', month:'long', day:'numeric', hour:'numeric', minute:'2-digit',
});
const dateOnly = new Intl.DateTimeFormat('en-US', {
  timeZone:'UTC', weekday:'long', month:'long', day:'numeric',
});

function localKey(date) {
  const parts=Object.fromEntries(sortable.formatToParts(date).map(({type,value})=>[type,value]));
  return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;
}

export function nextSession(appointments, plans = [], now = new Date()) {
  const current = localKey(now);
  const candidates = [];
  for (const row of appointments) {
    const date = new Date(row.starts_at);
    if (!Number.isFinite(+date) || date < now) continue;
    candidates.push({ order:localKey(date), label:readable.format(date) });
  }
  for (const plan of plans) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(plan.scheduled_on)) continue;
    const date=new Date(plan.scheduled_on+'T12:00:00Z');
    if (!Number.isFinite(+date)) continue;
    const match = plan.title?.match(/^(\d{1,2}):(\d{2})\s*([AP]M)\b/i);
    const timed = match && +match[1] >= 1 && +match[1] <= 12 && +match[2] < 60;
    const hour = timed ? +match[1]%12+(match[3].toUpperCase()==='PM' ? 12 : 0) : 0;
    const order = plan.scheduled_on + 'T' + (timed ? String(hour).padStart(2,'0')+':'+match[2] : 'ZZ');
    if (order < current) continue;
    const when = timed ? ' at '+ +match[1]+':'+match[2]+' '+match[3].toUpperCase() : '';
    candidates.push({ order,label:dateOnly.format(date)+when });
  }
  return candidates.sort((a,b)=>a.order.localeCompare(b.order))[0]?.label || '';
}
