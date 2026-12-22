let asr, queue = Promise.resolve();
const files = {};

async function load() {
  postMessage({ status: 'Kraunama biblioteka…' });
  const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5');
  postMessage({ status: 'Ruošiamas modelis…' });
  const gpu = await navigator.gpu?.requestAdapter();
  asr = await pipeline('automatic-speech-recognition', 'onnx-community/agirdi-ONNX', {
    device: gpu ? 'webgpu' : 'wasm',
    dtype: { encoder_model: 'q4', decoder_model_merged: 'q4' },
    progress_callback: p => {
      if (p.status !== 'progress') return;
      files[p.file] = p.loaded;
      const mb = Object.values(files).reduce((a, b) => a + b, 0) / 1e6;
      postMessage({ status: `Kraunamas modelis: ${mb.toFixed(0)} MB` });
    }
  });
  postMessage({ ready: true, status: gpu ? 'Paruošta' : 'Paruošta (be WebGPU veiks lėtai)' });
}
const loading = load().catch(e => postMessage({ status: 'Klaida (v2): ' + (e?.message || e) }));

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
