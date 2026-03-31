import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { auth, db } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { UserProfile } from './types';
import Layout from './components/Layout';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import TeamManager from './components/TeamManager';
import TaskManager from './components/TaskManager';
import TimeLogger from './components/TimeLogger';
import UserManager from './components/UserManager';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      
      if (currentUser) {
        const userDocRef = doc(db, 'users', currentUser.uid);
        const userDoc = await getDoc(userDocRef);
        
        if (userDoc.exists()) {
          setUserProfile(userDoc.data() as UserProfile);
        } else {
          // Create new user profile
          const newProfile: UserProfile = {
            uid: currentUser.uid,
            email: currentUser.email || '',
            displayName: currentUser.displayName || currentUser.email?.split('@')[0] || 'User',
            role: currentUser.email === 'afzaalinai@gmail.com' ? 'admin' : 'user',
            createdAt: serverTimestamp(),
          };
          await setDoc(userDocRef, newProfile);
          setUserProfile(newProfile);
        }
      } else {
        setUserProfile(null);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-[#141414]/10 border-t-[#141414] rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || !userProfile) {
    return <Auth />;
  }

  return (
    <Router>
      <Layout userProfile={userProfile}>
        <Routes>
          <Route path="/dashboard" element={<Dashboard userProfile={userProfile} />} />
          <Route path="/teams" element={userProfile.role === 'admin' ? <TeamManager /> : <Navigate to="/dashboard" />} />
          <Route path="/users" element={userProfile.role !== 'user' ? <UserManager currentUserProfile={userProfile} /> : <Navigate to="/dashboard" />} />
          <Route path="/tasks" element={<TaskManager userProfile={userProfile} />} />
          <Route path="/logs" element={<TimeLogger userProfile={userProfile} />} />
          <Route path="*" element={<Navigate to="/dashboard" />} />
        </Routes>
      </Layout>
    </Router>
  );
}
