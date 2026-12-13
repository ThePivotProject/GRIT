/* Mobile preview of the image-based builder. It uses sample/local data only. */
(() => {
  const setup = document.querySelector('.setup');
  const fields = [...setup.querySelectorAll('.fields > label')];
  const output = document.querySelector('#output');
  const controls = document.querySelector('main > .no-print');
  const generate = document.querySelector('#generate');
  let step = 0, itemIndex = 0, sessionIndex = 0, details = false;
  const stepLabel = document.createElement('div'); stepLabel.className = 'wizard-step';
  const nav = document.createElement('div'); nav.className = 'wizard-nav';
  setup.insertBefore(stepLabel, setup.querySelector('.fields'));
  setup.append(nav, document.querySelector('#status'));
  function showStep() {
    const total = Math.ceil(fields.length / 2);
    fields.forEach((field, index) => { field.hidden = Math.floor(index / 2) !== step; });
    stepLabel.textContent = `SESSION SETUP · ${step + 1} / ${total}`;
    generate.parentElement.hidden = step !== total - 1;
    nav.replaceChildren();
    if (step) nav.append(button('← Back', () => { step--; showStep(); }));
    else nav.append(button('Load saved', () => { if (!localStorage.getItem('grit-builder-v1')) { document.querySelector('#status').textContent='No workout saved on this device yet.'; return; } document.querySelector('#load').click(); }));
    if (step < total - 1) nav.append(button('Next →', () => { step++; showStep(); }, true));
  }
  function button(label, click, primary = false) {
    const element = document.createElement('button'); element.type='button'; element.textContent=label;
    if (primary) element.className='primary'; element.addEventListener('click', click); return element;
  }
  function clear(element) { element.replaceChildren(); }
  function el(tag, text, className) { const n=document.createElement(tag); if(text!==undefined)n.textContent=text; if(className)n.className=className; return n; }
  function showEditor() {
    clear(output); const s=plan.sessions[sessionIndex], item=s.items[itemIndex];
    if (!item) { itemIndex=0; return showSummary(); }
    const movement=D[item.i], card=el('section',undefined,'focus-card'+(details?' detail-screen':''));
    card.append(el('div',`${s.title} · ${itemIndex+1} / ${s.items.length}`,'wizard-step'),el('h2',movement[0]));
    if (!details && movement[3]) {
      const photos=el('div',undefined,'photos');
      [0,1].forEach(n=>{const img=document.createElement('img');img.src=`../../images/exercises/${movement[3]}-${n}.jpg`;img.alt=`${movement[0]} ${n?'finishing':'starting'} position`;photos.append(img)});card.append(photos);
    }
    if (!details) { card.append(el('p',movement[5]),el('small',`Coach cue: ${movement[6]}`),el('small',`${item.sets} sets · ${item.reps} · ${item.rest} rest`)); }
    else {
      const grid=el('div',undefined,'fields');
      ['sets','reps','rest'].forEach(key=>{const label=el('label',key.toUpperCase());const input=document.createElement('input');input.value=item[key];input.maxLength=60;input.addEventListener('change',()=>{item[key]=input.value});label.append(input);grid.append(label)});card.append(grid);
      const level=el('label','PROGRESSION');const select=document.createElement('select');['Scale it back','Standard','GET GRITTY'].forEach(v=>{const option=new Option(v,v);option.selected=item.level===v;select.add(option)});select.addEventListener('change',()=>item.level=select.value);level.append(select);card.append(level);
      const actions=el('div',undefined,'controls');actions.append(button('Swap',()=>{swap(sessionIndex,itemIndex)}),button('Remove',()=>{if(s.items.length<=1)return; s.items.splice(itemIndex,1);itemIndex=Math.min(itemIndex,s.items.length-1);showEditor()}));card.append(actions);
    }
    const actions=el('div',undefined,'result-nav');
    actions.append(button('← Workout',()=>{details=false;showSummary()}),button(details?'Done':'Edit',()=>{details=!details;showEditor()}));card.append(actions);
    if(!details){const next=el('div',undefined,'result-nav');if(itemIndex>0)next.append(button('← Previous',()=>{itemIndex--;showEditor()}));if(itemIndex<s.items.length-1)next.append(button('Next movement →',()=>{itemIndex++;showEditor()},true));card.append(next)}
    output.append(card);
  }
  function showSummary() {
    if (!plan) return;
    setup.hidden=true; output.hidden=false; clear(output);
    const s=plan.sessions[sessionIndex],card=el('section',undefined,'focus-card');
    card.append(el('div','WORKOUT PREVIEW · SAMPLE ONLY','wizard-step'),el('h2',s.title),el('p',`${plan.p.sport} · ${plan.p.role} · ${s.items.length} movements`),el('small','Review the movements before use. This preview saves only on this device; it is not connected to athlete accounts.'));
    card.append(button('View movements →',()=>{itemIndex=0;details=false;showEditor()},true));
    const sessions=el('div',undefined,'result-nav');
    if(sessionIndex>0)sessions.append(button('← Previous session',()=>{sessionIndex--;showSummary()}));
    if(sessionIndex<plan.sessions.length-1)sessions.append(button('Next session →',()=>{sessionIndex++;showSummary()}));
    if(sessions.childElementCount)card.append(sessions);
    const actions=el('div',undefined,'result-nav');
    actions.append(button('← Edit setup',()=>{output.hidden=true;setup.hidden=false;showStep()}),button('Program options',showProgram));card.append(actions);
    const save=el('div',undefined,'result-nav');save.append(button('Save on device',()=>{document.querySelector('#save').click();showSummary()}),button('Print / PDF',()=>window.print()));card.append(save);
    const status=el('small',document.querySelector('#status').textContent,'preview-note');card.append(status);output.append(card);
  }
  function showProgram() {
    clear(output);const card=el('section',undefined,'focus-card');card.append(el('div','PROGRAM OPTIONS','wizard-step'),el('h2','Build a program.'));
    const group=el('div',undefined,'fields');['weeks','days'].forEach(id=>{const original=document.querySelector('#'+id);const label=el('label',id==='weeks'?'WEEKS':'SESSIONS PER WEEK');const copy=original.cloneNode(true);copy.removeAttribute('id');copy.value=original.value;copy.addEventListener('change',()=>{original.value=copy.value});label.append(copy);group.append(label)});card.append(group,el('small','Review each session and adjust to readiness. Extending replaces the current program.'));
    const nav=el('div',undefined,'result-nav');nav.append(button('← Back',showSummary),button('Extend workout →',()=>{document.querySelector('#extend').click();sessionIndex=0;showSummary()},true));card.append(nav);output.append(card);
  }
  render = () => { sessionIndex=Math.min(sessionIndex,plan.sessions.length-1);showSummary(); };
  showStep();
})();
