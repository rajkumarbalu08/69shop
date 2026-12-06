import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  updateProfile, signOut, GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, collection, getDocs, getDoc, doc, setDoc, addDoc, query, where,
  orderBy, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyCJGhxrc-0LKxOEhvGnmcZlr0ignTC6SQI',
  authDomain: 'shop69-1.firebaseapp.com',
  projectId: 'shop69-1',
  storageBucket: 'shop69-1.firebasestorage.app',
  messagingSenderId: '493886821318',
  appId: '1:493886821318:web:e5c011deeab1f3700dd8c7',
});

export const auth = getAuth(app);
export const db = getFirestore(app);
export {
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile,
  signOut, GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail,
  collection, getDocs, getDoc, doc, setDoc, addDoc, query, where, orderBy, serverTimestamp,
};
