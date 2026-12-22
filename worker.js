let asr;
let queue = Promise.resolve();
const files = {};

async function load() {
  postMessage({ status: 'Kraunama kalbos atpažinimo biblioteka…' });
  const { pipeline, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5');

  const store = await caches.open('transformers-cache-v6');
  let saveError = '';
  env.useBrowserCache = false;
  env.useCustomCache = true;
  env.customCache = {
    match: key => store.match(key),
    put: async (key, response) => {
      try { await store.put(key, response); }
      catch (e) { saveError = e?.message || String(e); throw e; }
    }
  };

  const gpu = await navigator.gpu?.requestAdapter();
  // Agirdi yra didelis (Whisper large-v3-turbo). Telefonuose be WebGPU
  // naudojamas gerokai mažesnis daugiakalbis Whisper Small, kad tilptų į RAM.
  const model = gpu ? 'onnx-community/agirdi-ONNX' : 'onnx-community/whisper-small';
  const dtype = gpu && gpu.features?.has('shader-f16') ? 'q4f16' : 'q4';
  const mode = gpu ? `WebGPU, ${model.includes('agirdi') ? 'agirdi' : 'Whisper Small'}, ${dtype}` : `be WebGPU, Whisper Small ${dtype} (lengvesnis telefono režimas)`;

  const keys = async () => await store.keys();
  const has = async filename => (await keys()).some(r =>
    r.url.includes(model) && r.url.includes(filename)
  );
  const saved = async () =>
    await has(`encoder_model_${dtype}.onnx`) &&
    await has(`decoder_model_merged_${dtype}.onnx`);

  const offlineReady = await saved();
  if (!offlineReady && !navigator.onLine) {
    throw new Error('Modelis dar neatsisiųstas. Prisijunkite prie Wi-Fi ir palaukite, kol įkėlimas bus baigtas.');
  }

  const verb = offlineReady ? 'Įkeliama iš telefono' : 'Atsisiunčiama į telefoną';
  postMessage({ status: `${verb}: ${mode}` });

  asr = await pipeline('automatic-speech-recognition', model, {
    device: gpu ? 'webgpu' : 'wasm',
    dtype: { encoder_model: dtype, decoder_model_merged: dtype },
    progress_callback: p => {
      if (p.status !== 'progress') return;
      files[p.file] = p.loaded;
      const mb = Object.values(files).reduce((a, b) => a + b, 0) / 1e6;
      postMessage({ status: `${verb}: ${mb.toFixed(0)} MB · ${mode}` });
    }
  });

  const note = await saved()
    ? 'Paruošta. Modelis išsaugotas telefone'
    : 'Paruošta, bet modelis neišsaugotas' + (saveError ? ` (${saveError})` : '');
  postMessage({ ready: true, status: `${note} · ${mode}` });
}

const loading = load().catch(e => {
  postMessage({ status: 'Klaida įkeliant modelį: ' + (e?.message || e) });
});

onmessage = ({ data }) => {
  queue = queue.then(async () => {
    await loading;
    if (!asr) return;
    try {
      const result = await asr(data, {
        language: 'lithuanian',
        task: 'transcribe'
      });
      postMessage({ done: true, text: result.text.trim() });
    } catch (e) {
      postMessage({ done: true });
      postMessage({ status: 'Atpažinimo klaida: ' + (e?.message || e) });
    }
  });
};
