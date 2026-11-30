import {
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from './config';

export interface PerfilUsuario {
  uid: string;
  nombre: string;
  email: string;
  stats: {
    '1v1': { points: number; wins: number; games: number };
    '2v2': { points: number; wins: number; games: number };
    '1v5': { points: number; wins: number; games: number };
    ai: { facilWins: number; medioWins: number; dificilWins: number };
  };
}

export async function asegurarPerfilUsuario(user: User, nombreOpcional?: string): Promise<PerfilUsuario> {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    return snap.data() as PerfilUsuario;
  }

  const perfil: PerfilUsuario = {
    uid: user.uid,
    nombre: nombreOpcional || user.displayName || user.email?.split('@')[0] || 'Detective',
    email: user.email || '',
    stats: {
      '1v1': { points: 100, wins: 0, games: 0 },
      '2v2': { points: 100, wins: 0, games: 0 },
      '1v5': { points: 0, wins: 0, games: 0 },
      ai: { facilWins: 0, medioWins: 0, dificilWins: 0 },
    },
  };

  await setDoc(ref, perfil);
  return perfil;
}

export async function registrarConCorreo(email: string, password: string, nombre: string) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: nombre });
  return asegurarPerfilUsuario(cred.user, nombre);
}

export async function iniciarSesionCorreo(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return asegurarPerfilUsuario(cred.user);
}

export async function iniciarSesionGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  return asegurarPerfilUsuario(cred.user);
}

export async function cerrarSesion() {
  return signOut(auth);
}