/**
 * Visor de PDF que funciona en la tablet y en el APK (Android no muestra PDF dentro de la página):
 * dibuja cada página con pdf.js, a medida que aparecen al hacer scroll.
 */
import React from "react";

export const needsPdfJs = () =>
  typeof navigator !== "undefined" && (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || !!(window as any).Capacitor || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)));

function Page({ pdf, n, width }: { pdf: any; n: number; width: number }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = React.useState(1.414);
  const [seen, setSeen] = React.useState(n <= 2);
  React.useEffect(() => {
    if (seen || !box.current) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setSeen(true), { rootMargin: "800px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [seen]);
  React.useEffect(() => {
    if (!seen || !width) return;
    let task: any;
    let cancelled = false;
    pdf.getPage(n).then((page: any) => {
      if (cancelled || !ref.current) return;
      const base = page.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vp = page.getViewport({ scale: (width / base.width) * dpr });
      const c = ref.current;
      c.width = vp.width;
      c.height = vp.height;
      task = page.render({ canvasContext: c.getContext("2d")!, viewport: vp, canvas: c });
      task.promise.catch(() => {});
    });
    return () => {
      cancelled = true;
      task?.cancel?.();
    };
  }, [pdf, n, width, seen]);
  return (
    <div ref={box} className="bg-white shadow-md rounded-md overflow-hidden mx-auto" style={{ width, height: width * ratio }}>
      <canvas ref={ref} style={{ width: "100%", height: "100%" }} aria-label={`Página ${n}`} />
    </div>
  );
}

export function PdfView({ url }: { url: string }) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = React.useState<any>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [width, setWidth] = React.useState(0);
  React.useEffect(() => {
    let doc: any;
    (async () => {
      try {
        const lib: any = await import("pdfjs-dist");
        const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
        lib.GlobalWorkerOptions.workerSrc = worker;
        doc = await lib.getDocument({ url }).promise;
        setPdf(doc);
      } catch (e: any) {
        setError(e?.message || "No se pudo abrir el PDF");
      }
    })();
    return () => doc?.destroy?.();
  }, [url]);
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.min(el.clientWidth - 24, 1000)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={wrap} className="h-full overflow-auto py-3 space-y-3" data-pdfjs>
      {error && <p className="text-center font-bold p-6">😿 {error}</p>}
      {!pdf && !error && <div className="skeleton h-[70vh] mx-3" />}
      {pdf && width > 0 && Array.from({ length: pdf.numPages }, (_, i) => <Page key={i} pdf={pdf} n={i + 1} width={width} />)}
    </div>
  );
}

export default PdfView;
