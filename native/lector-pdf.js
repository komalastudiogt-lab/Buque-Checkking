// Lector de PDF para la app. Se empaqueta al compilar (ver build-apk.yml) y funciona sin internet.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';

globalThis.pdfjsWorker = worker;   // evita depender de un archivo aparte

window.LectorPDF = {
  abrir: async function (datos) {
    const tarea = pdfjs.getDocument({ data: datos, isEvalSupported: false, verbosity: 0 });
    const doc = await tarea.promise;
    return {
      n: doc.numPages,
      cerrar: function () { return tarea.destroy(); },
      // Dibuja la página con el ancho pedido y devuelve también sus textos con posición (centro, en píxeles)
      pagina: async function (i, ancho) {
        const pg = await doc.getPage(i), base = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: ancho / base.width });
        const can = document.createElement('canvas');
        can.width = Math.round(vp.width); can.height = Math.round(vp.height);
        await pg.render({ canvasContext: can.getContext('2d'), viewport: vp, background: '#fff' }).promise;
        const tc = await pg.getTextContent();
        const textos = tc.items.filter((t) => t.str && t.str.trim()).map((t) => {
          const m = pdfjs.Util.transform(vp.transform, t.transform), a = Math.atan2(m[1], m[0]);
          const w = t.width * vp.scale, h = Math.hypot(m[2], m[3]) * 0.7;
          return { s: t.str.trim(), x: m[4] + Math.cos(a) * w / 2 + Math.sin(a) * h / 2, y: m[5] + Math.sin(a) * w / 2 - Math.cos(a) * h / 2 };
        });
        pg.cleanup();
        return { can: can, textos: textos };
      }
    };
  }
};
