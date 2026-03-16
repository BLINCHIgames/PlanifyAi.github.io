import React, { useEffect, useState, useRef } from 'react';
import { useStore } from '../store';
import { auth, db } from '../firebase';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';
import { googleProvider } from '../firebase';
import { LogIn, LogOut, Loader2 } from 'lucide-react';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const isRemoteUpdate = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    const userRef = doc(db, 'users', user.uid);
    
    const unsubscribe = onSnapshot(userRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        isRemoteUpdate.current = true;
        useStore.setState({
          userContext: data.userContext || "I am a student looking to organize my days and prepare for upcoming exams.",
          events: data.events || [],
          goals: data.goals || [],
          tasks: data.tasks || [],
          streaks: data.streaks || { current: 0, longest: 0, lastActiveDate: null },
          history: data.history || []
        });
        setTimeout(() => {
          isRemoteUpdate.current = false;
        }, 100);
      } else {
        // Initialize user document with current store state
        const state = useStore.getState();
        setDoc(userRef, {
          userContext: state.userContext,
          events: state.events,
          goals: state.goals,
          tasks: state.tasks,
          streaks: state.streaks,
          history: state.history
        });
      }
    });

    return () => unsubscribe();
  }, [user]);

  // Subscribe to store changes and save to Firestore
  useEffect(() => {
    if (!user) return;

    const unsubscribe = useStore.subscribe((state, prevState) => {
      if (isRemoteUpdate.current) return;

      // Check if relevant data changed
      if (
        state.userContext !== prevState.userContext ||
        state.events !== prevState.events ||
        state.goals !== prevState.goals ||
        state.tasks !== prevState.tasks ||
        state.streaks !== prevState.streaks ||
        state.history !== prevState.history
      ) {
        const userRef = doc(db, 'users', user.uid);
        setDoc(userRef, {
          userContext: state.userContext,
          events: state.events,
          goals: state.goals,
          tasks: state.tasks,
          streaks: state.streaks,
          history: state.history
        }, { merge: true });
      }
    });

    return () => unsubscribe();
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-zinc-200 max-w-md w-full text-center space-y-6">
          <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto">
            <LogIn size={32} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Welcome to AI Planner</h1>
            <p className="text-zinc-500 mt-2">Sign in to sync your goals, tasks, and events across all your devices.</p>
          </div>
          <button
            onClick={() => signInWithPopup(auth, googleProvider)}
            className="w-full flex items-center justify-center gap-3 bg-zinc-900 text-white px-6 py-3 rounded-xl font-medium hover:bg-zinc-800 transition-colors"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
