import { useState, useEffect } from 'react';
import * as store from './lib/store.js';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Auth from './components/Auth.jsx';
import Onboarding from './components/Onboarding.jsx';
import Dashboard from './components/Dashboard.jsx';
import ConflictView from './components/ConflictView.jsx';

export default function App() {
  const [user, setUser] = useState(() => store.getCurrentUser());
  const [view, setView] = useState('dashboard');
  const [activeConflictId, setActiveConflictId] = useState(null);
  const [rel, setRel] = useState(null);
  const [userProfile, setUserProfile] = useState(null);

  useEffect(() => {
    if (!user) return;
    const relId = store.getUserRelationship(user.id);
    if (relId) setRel(store.getRelationship(relId));
    setUserProfile(store.getUserProfile(user.id));
  }, [user]);

  /** @param {import('./lib/store').User} u */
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
    setActiveConflictId(null);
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

  if (!user) {
    return (
      <ErrorBoundary fullPage>
        <Auth onAuth={handleAuth} />
      </ErrorBoundary>
    );
  }

  const relId = store.getUserRelationship(user.id);
  const needsOnboarding = !relId || !userProfile?.onboardingComplete;

  if (needsOnboarding) {
    return (
      <ErrorBoundary fullPage>
        <Onboarding
          user={user}
          existingRel={rel}
          onComplete={handleOnboardingComplete}
          onRelUpdate={handleRelUpdate}
        />
      </ErrorBoundary>
    );
  }

  if (view === 'conflict' && activeConflictId) {
    return (
      <ErrorBoundary fullPage message="Something went wrong in this conflict log. Your messages are saved — tap 'Try again' to reload.">
        <ConflictView
          conflictId={activeConflictId}
          user={user}
          rel={rel}
          userProfile={userProfile}
          onBack={() => { setView('dashboard'); handleRelUpdate(); }}
          onRelUpdate={handleRelUpdate}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary fullPage>
      <Dashboard
        user={user}
        rel={rel}
        userProfile={userProfile}
        onNewConflict={handleNewConflict}
        onOpenConflict={openConflict}
        onLogout={handleLogout}
        onRelUpdate={handleRelUpdate}
      />
    </ErrorBoundary>
  );
}
