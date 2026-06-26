import { useState, useEffect } from 'react';
import * as store from './lib/store.js';
import Auth from './components/Auth.jsx';
import Onboarding from './components/Onboarding.jsx';
import Dashboard from './components/Dashboard.jsx';
import ConflictView from './components/ConflictView.jsx';

export default function App() {
  const [user, setUser] = useState(() => store.getCurrentUser());
  const [view, setView] = useState('dashboard'); // dashboard | conflict
  const [activeConflictId, setActiveConflictId] = useState(null);
  const [rel, setRel] = useState(null);
  const [userProfile, setUserProfile] = useState(null);

  useEffect(() => {
    if (!user) return;
    const relId = store.getUserRelationship(user.id);
    if (relId) {
      setRel(store.getRelationship(relId));
    }
    setUserProfile(store.getUserProfile(user.id));
  }, [user]);

  const handleAuth = (u) => {
    store.setCurrentUser(u);
    setUser(u);
  };

  const handleLogout = () => {
    store.setCurrentUser(null);
    setUser(null);
    setRel(null);
    setUserProfile(null);
    setView('dashboard');
  };

  const handleOnboardingComplete = (profile, relationship) => {
    setUserProfile(profile);
    setRel(relationship);
  };

  const handleRelUpdate = () => {
    if (!user) return;
    const relId = store.getUserRelationship(user.id);
    if (relId) setRel(store.getRelationship(relId));
    setUserProfile(store.getUserProfile(user.id));
  };

  const openConflict = (conflictId) => {
    setActiveConflictId(conflictId);
    setView('conflict');
  };

  const handleNewConflict = () => {
    if (!rel) return;
    const conflict = store.createConflict(rel.id, user.id);
    openConflict(conflict.id);
  };

  if (!user) return <Auth onAuth={handleAuth} />;

  const relId = store.getUserRelationship(user.id);
  const needsOnboarding = !relId || !userProfile?.onboardingComplete;

  if (needsOnboarding) {
    return (
      <Onboarding
        user={user}
        existingRel={rel}
        onComplete={handleOnboardingComplete}
        onRelUpdate={handleRelUpdate}
      />
    );
  }

  if (view === 'conflict' && activeConflictId) {
    return (
      <ConflictView
        conflictId={activeConflictId}
        user={user}
        rel={rel}
        userProfile={userProfile}
        onBack={() => { setView('dashboard'); handleRelUpdate(); }}
        onRelUpdate={handleRelUpdate}
      />
    );
  }

  return (
    <Dashboard
      user={user}
      rel={rel}
      userProfile={userProfile}
      onNewConflict={handleNewConflict}
      onOpenConflict={openConflict}
      onLogout={handleLogout}
      onRelUpdate={handleRelUpdate}
    />
  );
}
