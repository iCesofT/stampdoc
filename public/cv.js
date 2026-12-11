let loading;

// Carga OpenCV.js la primera vez que se necesita. Se devuelve { cv } y no cv a secas:
// el módulo de Emscripten tiene `then`, y resolver una promesa con él nunca termina.
export function loadCv() {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/vendor/opencv.js';
    s.onload = async () => {
      try {
        let cv = window.cv;
        if (cv instanceof Promise) cv = await cv;
        else if (!cv.Mat) await new Promise((r) => { cv.onRuntimeInitialized = r; });
        resolve({ cv });
      } catch (err) {
        loading = null;
        reject(err);
      }
    };
    s.onerror = () => {
      loading = null;
      reject(new Error('No se pudo cargar el detector de documentos.'));
    };
    document.head.append(s);
  });
  return loading;
}
