import { auth, onAuthStateChanged } from './firebase.js';

export const session = { user: null, ready: false };
const subs = new Set();
const ready = new Promise((res) =>
  onAuthStateChanged(auth, (u) => {
    session.user = u; session.ready = true;
    subs.forEach((fn) => fn(u)); res(u);
  }));

export const whenReady = () => ready;
export const onAuth = (fn) => { subs.add(fn); if (session.ready) fn(session.user); };
