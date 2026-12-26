/* الاتصال بـ Firebase للوحة الطلبات */
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendEmailVerification, sendPasswordResetEmail, signOut,
  applyActionCode, confirmPasswordReset
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import {
  getFirestore, collection, query, orderBy, limit, onSnapshot, doc, getDoc, updateDoc, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const app = initializeApp(window.STORE_CONFIG.firebase);
const auth = getAuth(app), db = getFirestore(app);
auth.languageCode = "ar";

export const watchUser = cb => onAuthStateChanged(auth, cb);
export const login = (e, p) => signInWithEmailAndPassword(auth, e, p);
export async function signup(e, p) {
  const { user } = await createUserWithEmailAndPassword(auth, e, p);
  await sendEmailVerification(user);
}
export const resend = () => sendEmailVerification(auth.currentUser);
export const forgot = e => sendPasswordResetEmail(auth, e);
export const confirmEmail = code => applyActionCode(auth, code);
export const resetPassword = (code, p) => confirmPasswordReset(auth, code, p);
export const logout = () => signOut(auth);

// يرجع: "admin" أو "unverified" أو "denied"
export async function access() {
  const u = auth.currentUser;
  if (!u.emailVerified) await u.reload();
  if (!u.emailVerified) return "unverified";
  await u.getIdToken(true);
  return (await getDoc(doc(db, "admins", u.email.toLowerCase()))).exists() ? "admin" : "denied";
}

export const watchOrders = (max, cb, err) => onSnapshot(
  query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(max)),
  s => cb(s.docs.map(d => { const o = d.data(); return { ...o, id: d.id, createdAt: o.createdAt.toDate() }; })), err);
export const setStatus = (id, status) => updateDoc(doc(db, "orders", id), { status, updatedAt: serverTimestamp() });
export const setNote = (id, adminNote) => updateDoc(doc(db, "orders", id), { adminNote, updatedAt: serverTimestamp() });
export const removeOrder = id => deleteDoc(doc(db, "orders", id));
