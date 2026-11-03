// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import { collection } from "firebase/firestore";
import { doc } from "firebase/firestore";
import { onSnapshot } from "firebase/firestore";
import { setDoc } from "firebase/firestore";
import { fetchSpaceField, saveSpaceField } from "./cartas";
import { db } from "./firebase";

export const DEVICES_COLLECTION = "dispositivos_activos";

export function detectDevice() {
  const t14 = navigator.userAgent;
  let e = "Desconocido",
    n = "Navegador",
    r = "desktop";
  return (
    /iPad|iPhone|iPod/.test(t14) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
      ? ((e = "iOS (iPhone/iPad)"), (r = "mobile"))
      : /Android/.test(t14)
        ? ((e = "Android"), (r = "mobile"))
        : /Windows/.test(t14)
          ? ((e = "Windows"), (r = "desktop"))
          : /Macintosh|Mac OS X/.test(t14)
            ? ((e = "macOS"), (r = "desktop"))
            : /Linux/.test(t14) && ((e = "Linux"), (r = "desktop")),
    /Edg/.test(t14)
      ? (n = "Microsoft Edge")
      : /Chrome|CriOS/.test(t14) && !/Edg/.test(t14)
        ? (n = "Google Chrome")
        : /Safari/.test(t14) && !/Chrome/.test(t14)
          ? (n = "Apple Safari")
          : /Firefox|FxiOS/.test(t14) && (n = "Mozilla Firefox"),
    { os: e, browser: n, deviceType: r }
  );
}

export function getDeviceId() {
  let t14 = localStorage.getItem("sophia_portal_device_id");
  return (
    t14 ||
      ((t14 = `dev-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`),
      localStorage.setItem("sophia_portal_device_id", t14)),
    t14
  );
}

export let lastTrackedAt = 0;

export async function trackDevice(t14 = "hub") {
  const e = Date.now();
  if (!(e - lastTrackedAt < 5e3)) {
    lastTrackedAt = e;
    try {
      const n = getDeviceId(),
        { os: r, browser: i, deviceType } = detectDevice(),
        s = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Bogota",
        o = `${window.innerWidth}x${window.innerHeight}`,
        l = Number(localStorage.getItem("sophia_portal_visits") || "0") + 1;
      localStorage.setItem("sophia_portal_visits", String(l));
      const c = `${deviceType === "mobile" ? "\u{1F4F1}" : "\u{1F4BB}"} ${r} (${i})`,
        h = {
          deviceId: n,
          deviceName: c,
          deviceType,
          browser: i,
          os: r,
          screenSize: o,
          timezone: s,
          lastSeen: Date.now(),
          firstSeen: Number(localStorage.getItem("sophia_portal_first_seen") || String(Date.now())),
          currentTab: t14,
          visitsCount: l,
        },
        p = ((await fetchSpaceField("dispositivos-activos-v1")) || []).filter((b) => b.deviceId !== n),
        g = [h, ...p].slice(0, 20);
      await saveSpaceField("dispositivos-activos-v1", g);
      const y = doc(db, DEVICES_COLLECTION, n);
      setDoc(y, h, { merge: true }).catch(() => {});
    } catch (n) {
      console.warn("Device tracking error:", n);
    }
  }
}

export function subscribeToDevices(t14) {
  const e = async () => {
    const i = await fetchSpaceField("dispositivos-activos-v1");
    i && Array.isArray(i) && (i.sort((a, s) => s.lastSeen - a.lastSeen), t14(i));
  };
  e();
  const n = setInterval(e, 5e3);
  let r = () => {};
  try {
    const i = collection(db, DEVICES_COLLECTION);
    r = onSnapshot(
      i,
      (a) => {
        const s = a.docs.map((o) => ({
          deviceId: o.id,
          deviceName: o.data().deviceName || "Dispositivo",
          deviceType: o.data().deviceType || "desktop",
          browser: o.data().browser || "Navegador",
          os: o.data().os || "Sistema",
          screenSize: o.data().screenSize || "",
          timezone: o.data().timezone || "America/Bogota",
          lastSeen: o.data().lastSeen || 0,
          firstSeen: o.data().firstSeen || 0,
          currentTab: o.data().currentTab || "hub",
          visitsCount: o.data().visitsCount || 1,
        }));
        s.length > 0 && (s.sort((o, l) => l.lastSeen - o.lastSeen), t14(s));
      },
      (a) => {
        console.warn("Firestore devices onSnapshot offline:", a);
      },
    );
  } catch {}
  return () => {
    (clearInterval(n), r());
  };
}

export function describeLastSeen(t14) {
  if (!t14) return { text: "Desconocido", isOnline: false };
  const e = Math.floor((Date.now() - t14) / 1e3);
  if (e < 120) return { text: "En l\xEDnea ahora mismo \u{1F7E2}", isOnline: true };
  if (e < 3600) {
    const r = Math.floor(e / 60);
    return { text: `Hace ${r} min${r > 1 ? "s" : ""}`, isOnline: false };
  }
  if (e < 86400) {
    const r = Math.floor(e / 3600);
    return { text: `Hace ${r} hora${r > 1 ? "s" : ""}`, isOnline: false };
  }
  const n = Math.floor(e / 86400);
  return { text: `Hace ${n} d\xEDa${n > 1 ? "s" : ""}`, isOnline: false };
}
