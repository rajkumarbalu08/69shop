import {
  auth, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, signOut,
  GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail, db, doc, setDoc, serverTimestamp,
} from '../firebase.js';
import { navigate } from '../router.js';
import { esc, toast, $ } from '../ui.js';

const MESSAGES = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/user-not-found': 'No account found with that email.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/popup-closed-by-user': 'Sign-in was cancelled.',
  'auth/too-many-requests': 'Too many attempts. Try again later.',
};
const msg = (e) => MESSAGES[e.code] || 'Something went wrong. Please try again.';

const saveProfile = (u, extra = {}) =>
  setDoc(doc(db, 'users', u.uid), { email: u.email, name: u.displayName || '', updatedAt: serverTimestamp(), ...extra }, { merge: true }).catch(() => {});

export function authPage({ query }, mode = 'login') {
  const signup = mode === 'signup';
  const next = query.next || '/account';
  $('#view').innerHTML = `<div class="container auth">
    <form class="panel" id="form" novalidate>
      <h1>${signup ? 'Create your account' : 'Welcome back'}</h1>
      <p class="muted">${signup ? 'Join 69Shop.in to track orders and check out faster.' : 'Sign in to continue.'}</p>
      <div class="alert" id="err" role="alert" hidden></div>
      ${signup ? '<label class="field">Full name<input name="name" autocomplete="name" required></label>' : ''}
      <label class="field">Email<input name="email" type="email" autocomplete="email" required></label>
      <label class="field">Password<input name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="6" required></label>
      <button class="btn btn-lg block" id="go">${signup ? 'Create account' : 'Sign in'}</button>
      <div class="or"><span>or</span></div>
      <button type="button" class="btn btn-ghost block" id="google">Continue with Google</button>
      ${signup ? '' : '<button type="button" class="link" id="reset">Forgot password?</button>'}
      <p class="muted small center">${signup ? 'Already have an account? <a href="#/login' : 'New here? <a href="#/signup'}${query.next ? '?next=' + encodeURIComponent(query.next) : ''}">${signup ? 'Sign in' : 'Create an account'}</a></p>
    </form></div>`;

  const err = $('#err');
  const fail = (e) => { err.textContent = msg(e); err.hidden = false; };
  const busy = (on) => { $('#go').disabled = on; $('#google').disabled = on; };
  const done = () => { toast(signup ? 'Account created' : 'Signed in', 'ok'); navigate(next); };

  $('#form').addEventListener('submit', async (e) => {
    e.preventDefault(); err.hidden = true;
    const f = new FormData(e.target);
    busy(true);
    try {
      if (signup) {
        const { user } = await createUserWithEmailAndPassword(auth, f.get('email').trim(), f.get('password'));
        await updateProfile(user, { displayName: f.get('name').trim() });
        await saveProfile(user, { name: f.get('name').trim(), createdAt: serverTimestamp() });
      } else {
        await signInWithEmailAndPassword(auth, f.get('email').trim(), f.get('password'));
      }
      done();
    } catch (x) { fail(x); busy(false); }
  });
  $('#google').addEventListener('click', async () => {
    err.hidden = true; busy(true);
    try { const { user } = await signInWithPopup(auth, new GoogleAuthProvider()); await saveProfile(user); done(); }
    catch (x) { fail(x); busy(false); }
  });
  $('#reset')?.addEventListener('click', async () => {
    const email = $('input[name=email]').value.trim();
    if (!email) { err.textContent = 'Enter your email above first.'; err.hidden = false; return; }
    try { await sendPasswordResetEmail(auth, email); toast('Password reset email sent', 'ok'); } catch (x) { fail(x); }
  });
}

export const logout = async () => { await signOut(auth); toast('Signed out'); navigate('/'); };
export { esc };
