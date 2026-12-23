const $ = id => document.getElementById(id);
const text = $('text'), rec = $('rec'), status = $('status');
// sessionStorage išsivalo uždarius programėlę
text.value = sessionStorage.getItem('text') || '';
const save = () => sessionStorage.setItem('text', text.value);
text.oninput = save;
$('copy').onclick = () => navigator.clipboard.writeText(text.value);
$('clear').onclick = () => { if (confirm('Ištrinti tekstą?')) { text.value = ''; save(); } };

// Pirma įjungiame service worker, kad apsaugos galiotų ir modelio gijai
await navigator.serviceWorker.register('sw.js');
if (!navigator.serviceWorker.controller)
  await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
navigator.storage?.persist?.();
// vieną kartą perkrauname, kad įsigaliotų service worker antraštės
if (!crossOriginIsolated && !sessionStorage.getItem('reloaded')) {
  sessionStorage.setItem('reloaded', '1');
  location.reload();
}

const worker = new Worker('worker.js' + location.search, { type: 'module' });
let pending = 0;
let loadStatus = 'Paleidžiama', seconds = 0;
const clock = setInterval(() => status.textContent = `${loadStatus} · ${++seconds} s`, 1000);
worker.onmessage = ({ data }) => {
  if (data.status) status.textContent = loadStatus = data.status;
  if (data.ready || data.status?.startsWith('Klaida')) clearInterval(clock);
  if (data.ready) rec.disabled = false;
  if (data.done) {
    pending--;
    if (data.text) { text.value = (text.value + ' ' + data.text).trim(); save(); }
    if (!pending) status.textContent = stream ? 'Klausau…' : 'Paruošta';
  }
};
worker.onerror = e => { clearInterval(clock); status.textContent = 'Nepavyko paleisti modelio (v8): ' + (e.message || 'worker.js neįsikėlė'); };

let stream, ctx, node, chunks = [], length = 0, silence = 0, voiced = false;

function flush() {
  if (voiced) {
    const all = new Float32Array(length);
    let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    const ratio = ctx.sampleRate / 16000;
    const out = new Float32Array(Math.floor(all.length / ratio));
    for (let i = 0; i < out.length; i++) {
      const a = Math.floor(i * ratio), b = Math.floor((i + 1) * ratio);
      let s = 0;
      for (let j = a; j < b; j++) s += all[j];
      out[i] = s / (b - a);
    }
    pending++;
    status.textContent = 'Atpažįstama…';
    worker.postMessage(out, [out.buffer]);
  }
  chunks = []; length = 0; silence = 0; voiced = false;
}

async function start() {
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  ctx = new AudioContext();
  node = ctx.createScriptProcessor(4096, 1, 1);
  node.onaudioprocess = e => {
    const d = e.inputBuffer.getChannelData(0);
    const loud = Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length) > 0.012;
    chunks.push(d.slice()); length += d.length;
    if (loud) { voiced = true; silence = 0; } else silence += d.length;
    // tylos pradžioje nekaupiame
    if (!voiced && chunks.length > 4) length -= chunks.shift().length;
    // kerpame ties pauze arba po 22 s
    if (voiced && (silence > ctx.sampleRate * 2 || length > ctx.sampleRate * 22)) flush();
  };
  ctx.createMediaStreamSource(stream).connect(node);
  node.connect(ctx.destination);
}

function stop() {
  node.disconnect();
  stream.getTracks().forEach(t => t.stop());
  flush();
  ctx.close();
  stream = null;
}

rec.onclick = async () => {
  try {
    if (stream) stop(); else await start();
    rec.textContent = stream ? '■ Stabdyti' : '● Įrašyti';
    rec.classList.toggle('on', !!stream);
    if (!pending) status.textContent = stream ? 'Klausau…' : 'Paruošta';
  } catch { status.textContent = 'Nepavyko įjungti mikrofono'; }
};
