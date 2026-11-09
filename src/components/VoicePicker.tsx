import React from "react";
import { DG_VOICES, NATURAL_VOICES, pickSpanishVoice, spanishVoices, voicePrefs, voiceProvider, type VoiceProvider, type VoiceSurface } from "../lib/voice";

/**
 * Lista para elegir la voz de Cinnabot. Se usa en el modo voz del chat y en las clases;
 * cada lugar recuerda su propia elección (el chat parte con Gemini, las clases con Deepgram).
 */
const PROVIDERS: { id: VoiceProvider; name: string; note: string }[] = [
  { id: "deepgram", name: "Deepgram", note: "La más natural · usa créditos" },
  { id: "gemini", name: "Gemini", note: "Natural y gratis · se acaba durante el día" },
  { id: "system", name: "Navegador", note: "Gratis y sin límite" },
];

export function VoiceList({ surface, onPicked }: { surface: VoiceSurface; onPicked: () => void }) {
  const [prov, setProv] = React.useState<VoiceProvider>(() => voiceProvider.get(surface));
  const [tab, setTab] = React.useState<VoiceProvider>(prov);
  const [dg, setDg] = React.useState(voicePrefs.dg);
  const [natural, setNatural] = React.useState(voicePrefs.natural);
  const [sys, setSys] = React.useState(() => localStorage.getItem("sophia_voice_name") || "");
  const [browserVoices, setBrowserVoices] = React.useState<SpeechSynthesisVoice[]>([]);
  React.useEffect(() => {
    const load = () => setBrowserVoices(spanishVoices());
    load();
    speechSynthesis?.addEventListener?.("voiceschanged", load);
    return () => speechSynthesis?.removeEventListener?.("voiceschanged", load);
  }, []);

  const choose = (p: VoiceProvider, apply: () => void) => {
    apply();
    voiceProvider.set(surface, p);
    setProv(p);
    onPicked();
  };
  const order = surface === "clase" ? PROVIDERS : [PROVIDERS[1], PROVIDERS[0], PROVIDERS[2]];
  const row = (on: boolean) =>
    `block w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left text-[12px] font-bold hover:bg-sky-50 dark:hover:bg-white/10 ${on ? "text-pink-500" : "text-slate-700 dark:text-slate-100"}`;
  const sysOn = (name: string) => (sys ? sys === name : pickSpanishVoice()?.name === name);

  return (
    <div>
      <p className="px-2 pb-1 pt-1 text-[10px] font-black uppercase tracking-wider opacity-50">Voz de Cinnabot</p>
      <div className="flex gap-1 px-1 pb-1">
        {order.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setTab(p.id)}
            className={`flex-1 cursor-pointer rounded-xl px-1.5 py-1.5 text-[11px] font-extrabold transition ${
              tab === p.id ? "bg-sky-500 text-white shadow" : "bg-white/60 text-slate-700 hover:bg-white dark:bg-white/10 dark:text-slate-100"
            }`}
          >
            {prov === p.id ? "● " : ""}
            {p.name}
          </button>
        ))}
      </div>
      <p className="px-2.5 pb-1 text-[10.5px] font-semibold opacity-60">
        {PROVIDERS.find((p) => p.id === tab)!.note}
        {prov === tab ? " · en uso" : " · toca una voz para usarla"}
      </p>
      {tab === "deepgram" &&
        DG_VOICES.map((v) => {
          const on = prov === "deepgram" && dg === v.id;
          return (
            <button key={v.id} type="button" className={row(on) + " capitalize"} onClick={() => choose("deepgram", () => ((voicePrefs.dg = v.id), setDg(v.id)))}>
              {on ? "♥ " : ""}
              {v.id} <span className="font-semibold normal-case opacity-50">· {v.desc}</span>
            </button>
          );
        })}
      {tab === "gemini" &&
        NATURAL_VOICES.map((v) => {
          const on = prov === "gemini" && natural === v.id;
          return (
            <button key={v.id} type="button" className={row(on)} onClick={() => choose("gemini", () => ((voicePrefs.natural = v.id), setNatural(v.id)))}>
              {on ? "♥ " : ""}
              {v.id} <span className="font-semibold opacity-50">· {v.desc}</span>
            </button>
          );
        })}
      {tab === "system" && (
        <>
          {browserVoices.length === 0 && <p className="px-2.5 py-1 text-[11.5px] font-semibold opacity-60">Este navegador no tiene voces en español.</p>}
          {browserVoices.map((v) => {
            const on = prov === "system" && sysOn(v.name);
            return (
              <button key={v.name} type="button" className={row(on)} onClick={() => choose("system", () => (localStorage.setItem("sophia_voice_name", v.name), setSys(v.name)))}>
                {on ? "♥ " : ""}
                {v.name.replace(/^Microsoft |^Google /, "")} <span className="font-semibold opacity-50">· {v.lang}</span>
              </button>
            );
          })}
          <p className="px-2.5 pt-1 text-[10px] font-semibold opacity-50">Tip: en Edge, las voces «Online (Natural)» suenan casi humanas.</p>
        </>
      )}
    </div>
  );
}
