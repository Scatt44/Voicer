let asr, queue = Promise.resolve();
const files = {};

async function load() {
  postMessage({ status: 'Kraunama biblioteka…' });
  const { pipeline, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5');
  // Modelio failus saugome patys, kad matytųsi, ar įrašymas pavyko
  const store = await caches.open('transformers-cache');
  let saveError = '';
  env.useBrowserCache = false;
  env.useCustomCache = true;
  env.customCache = {
    match: key => store.match(key),
    put: async (key, res) => {
      try { await store.put(key, res); }
      catch (e) { saveError = e.message; throw e; }
    }
  };
  const has = async name => (await store.keys()).some(r => r.url.includes(name));
  const saved = async () => await has('encoder_model') && await has('decoder_model_merged');
  const offlineReady = await saved();
  if (!offlineReady && !navigator.onLine)
    throw new Error('modelis dar neišsaugotas. Įjunkite Wi-Fi ir palaukite, kol pamatysite „Paruošta“.');
  const verb = offlineReady ? 'Įkeliama iš telefono' : 'Siunčiama';
  postMessage({ status: verb + '…' });
  const gpu = await navigator.gpu?.requestAdapter();
  asr = await pipeline('automatic-speech-recognition', 'onnx-community/agirdi-ONNX', {
    device: gpu ? 'webgpu' : 'wasm',
    dtype: { encoder_model: 'q4', decoder_model_merged: 'q4' },
    progress_callback: p => {
      if (p.status !== 'progress') return;
      files[p.file] = p.loaded;
      const mb = Object.values(files).reduce((a, b) => a + b, 0) / 1e6;
      postMessage({ status: `${verb}: ${mb.toFixed(0)} MB` });
    }
  });
  const note = await saved()
    ? 'Paruošta. Modelis išsaugotas telefone'
    : 'Paruošta, bet modelis NEIŠSAUGOTAS ' + saveError;
  postMessage({ ready: true, status: note + (gpu ? '' : ' (be WebGPU veiks lėtai)') });
}
const loading = load().catch(e => postMessage({ status: 'Klaida (v3): ' + (e?.message || e) }));

onmessage = ({ data }) => {
  queue = queue.then(async () => {
    await loading;
    try {
      const r = await asr(data, { language: 'lithuanian', task: 'transcribe' });
      postMessage({ done: true, text: r.text.trim() });
    } catch (e) {
      postMessage({ done: true });
      postMessage({ status: 'Klaida: ' + e.message });
    }
  });
};
