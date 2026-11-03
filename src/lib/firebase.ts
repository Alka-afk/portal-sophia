// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import { GoogleAuthProvider } from "firebase/auth";
import { getApp } from "firebase/app";
import { getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { initializeApp } from "firebase/app";

export const g0e = "hubsoph-produccion";

export const x0e = "1:638253607962:web:f78b0992742ac72bfff5a3";

export const y0e = "AIzaSyCrKEfqerwccf-3W4fiZ5_o7KZyy1sb6uM";

export const b0e = "hubsoph-produccion.firebaseapp.com";

export const B0e = "hubsoph-produccion.firebasestorage.app";

export const C0e = "638253607962";

export const v0e = "G-GVW5TJSKYL";

export const w0e = "638253607962-2i6po5fo0l9beflg0f5agv5h0stfil34.apps.googleusercontent.com";

export const T0e = "";

export const firebaseConfig = {
  projectId: g0e,
  appId: x0e,
  apiKey: y0e,
  authDomain: b0e,
  storageBucket: B0e,
  messagingSenderId: C0e,
  measurementId: v0e,
  oauthClientId: w0e,
  recaptchaSiteKey: T0e,
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(firebaseApp);

export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({ prompt: "select_account" });

export const db = getFirestore(firebaseApp);
