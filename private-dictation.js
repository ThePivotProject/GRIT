const modelUrl = 'https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-en-us-0.15.tar.gz';
let loadingModel;

function getModel() {
  if (!loadingModel) {
    loadingModel = new Promise((resolve,reject) => {
      if (window.Vosk) return resolve();
      const script = document.createElement('script');
      script.src = new URL('./vendor/vosk-0.0.8.js',document.baseURI).href;
      script.onload = resolve;
      script.onerror = () => { script.remove(); reject(new Error('Could not load private dictation.')); };
      document.head.append(script);
    }).then(() => window.Vosk.createModel(modelUrl,-1))
      .catch(error => { loadingModel = null; throw error; });
  }
  return loadingModel;
}

export function startNativeDictation({ status, transcript, complete, error }) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = Speech ? new Speech() : null;
  if (!recognition || !('processLocally' in recognition)) return null;
  recognition.processLocally = true;
  recognition.lang = 'en-US';
  recognition.continuous = false;
  let done = false;
  recognition.onstart = () => status('Dictating now…');
  recognition.onresult = event => transcript(Array.from(event.results).map(result => result[0].transcript).join(' ').trim());
  recognition.onerror = () => { done = true; error('On-device browser dictation was unavailable. Tap Start listening to use GRIT’s local engine.'); };
  recognition.onend = () => { if (!done) complete(); };
  try { recognition.start(); } catch { return null; }
  return {
    stop:() => recognition.stop(),
    cancel:() => { done = true; recognition.abort(); },
  };
}

export function startLocalDictation({ status, transcript, complete, error }) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || !navigator.mediaDevices?.getUserMedia) throw new Error('Microphone access is unavailable. You can type your request here.');
  let stream, context, source, process, silentOutput, recognizer, timeout;
  let closed = false, stopping = false;
  let parts = [];
  let partial = '';
  let activeAt = 0, lastSound = 0, starting = 0;

  function stopAudio() {
    clearTimeout(timeout);
    if (process) process.onaudioprocess = null;
    for (const node of [source,process,silentOutput]) node?.disconnect();
    stream?.getTracks().forEach(track => track.stop());
    if (context && context.state !== 'closed') void context.close().catch(()=>{});
  }
  function finish() {
    if (closed) return;
    closed = true;
    stopAudio();
    recognizer?.remove();
    complete();
  }
  function stop() {
    if (closed || stopping) return;
    stopping = true;
    stopAudio();
    if (!recognizer) return finish();
    status('Finishing your transcript…');
    const pending = [...parts,partial].filter(Boolean).join(' ');
    recognizer.retrieveFinalResult();
    timeout = setTimeout(() => { transcript(pending); finish(); },1800);
  }
  function cancel() {
    if (closed) return;
    closed = true;
    stopAudio();
    recognizer?.remove();
  }

  context = new Audio();
  void context.resume().catch(()=>{});
  status('Loading private dictation. The first use downloads a speech model.');
  const microphone = navigator.mediaDevices.getUserMedia({
    audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false,
  }).then(result => {
    stream = result;
    if (closed || stopping) result.getTracks().forEach(track => track.stop());
    return result;
  });
  Promise.all([microphone,getModel()]).then(async ([media,model]) => {
    if (closed || stopping) return;
    await context.resume();
    if (closed || stopping) return;
    recognizer = new model.KaldiRecognizer(context.sampleRate);
    recognizer.on('partialresult', event => {
      if (closed || stopping) return;
      partial = event.result.partial;
      transcript([...parts,partial].filter(Boolean).join(' '));
    });
    recognizer.on('result', event => {
      if (closed) return;
      partial = '';
      if (event.result.text) parts.push(event.result.text);
      transcript(parts.join(' '));
      if (stopping) finish();
    });
    source = context.createMediaStreamSource(media);
    process = context.createScriptProcessor(4096,1,1);
    silentOutput = context.createGain();
    silentOutput.gain.value = 0;
    starting = Date.now();
    process.onaudioprocess = event => {
      const now = Date.now();
      const buffer = event.inputBuffer;
      const audio = buffer.getChannelData(0);
      let square = 0;
      for (let i=0;i<audio.length;i++) square += audio[i]*audio[i];
      if (Math.sqrt(square/audio.length) >= .018) {
        if (!activeAt) activeAt = now;
        lastSound = now;
      }
      recognizer.acceptWaveform(buffer);
      if ((activeAt && now-lastSound > 1750) || (!activeAt && now-starting > 12000) || now-starting > 90000) stop();
    };
    source.connect(process);
    process.connect(silentOutput);
    silentOutput.connect(context.destination);
    status('Dictating now…');
  }).catch(cause => {
    if (closed || stopping) return;
    cancel();
    error(cause?.name === 'NotAllowedError' ? 'Allow microphone access for GRIT, or type your request here.' :
      'Private dictation could not start. Check your connection and try again, or type your request.');
  });
  return { stop, cancel };
}
