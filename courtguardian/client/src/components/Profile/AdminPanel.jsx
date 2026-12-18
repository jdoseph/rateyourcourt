import React, { useEffect, useRef, useState } from 'react';
import { Tab, Tabs } from 'react-bootstrap';
import { useAuth } from '../../context/AuthContext';
import DiscoverCourts from '../Discovery/DiscoverCourts';
import SuggestionsTab from '../Admin/SuggestionsTab';
import VerificationsTab from '../Admin/VerificationsTab';
import CourtsTab from '../Admin/CourtsTab';
import JobMonitor from '../Admin/JobMonitor';
import StatsTab from '../Admin/StatsTab';
import PhotosTab from '../Admin/PhotosTab';
import useVerificationStats from '../Admin/useVerificationStats';
import '../Admin/Admin.css';

// adminOnly tabs call requireAdmin routes; the rest are requireModerator.
const TABS = [
  { id: 'discovery', label: 'Discovery', adminOnly: true },
  { id: 'suggestions', label: 'Suggestions' },
  { id: 'verifications', label: 'Verify data' },
  { id: 'photos', label: 'Photos' },
  { id: 'management', label: 'Courts', adminOnly: true },
  { id: 'jobs', label: 'Jobs', adminOnly: true },
  { id: 'stats', label: 'Statistics', adminOnly: true },
];

export default function AdminPanel({ user }) {
  const auth = useAuth();
  // The prop covers the gap until App.js reads the user from AuthContext; the server re-checks roles anyway.
  const isAdmin = auth.isAdmin || user?.role === 'admin';
  const tabs = TABS.filter((t) => isAdmin || !t.adminOnly);
  const [activeTab, setActiveTab] = useState(tabs[0].id);
  const { stats: verificationStats, onReviewed } = useVerificationStats();
  const current = tabs.some((t) => t.id === activeTab) ? activeTab : tabs[0].id;
  const rootRef = useRef(null);

  // The tab strip scrolls sideways on phones; keep the selected tab fully in view.
  useEffect(() => {
    rootRef.current?.querySelector('[role="tab"][aria-selected="true"]')
      ?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [current]);

  const panel = (tabId) => {
    switch (tabId) {
      case 'discovery':
        return (
          <div className="admin-tab">
            <div className="admin-tab__head">
              <h3>Court discovery</h3>
              <p className="ryc-meta">Enter an address or use your current location, then pick a sport and radius.</p>
            </div>
            <DiscoverCourts />
          </div>
        );
      case 'suggestions': return <SuggestionsTab />;
      case 'verifications': return <VerificationsTab stats={verificationStats} onReviewed={onReviewed} />;
      case 'photos': return <PhotosTab />;
      case 'management': return <CourtsTab />;
      case 'jobs': return <JobMonitor />;
      case 'stats': return <StatsTab />;
      default: return null;
    }
  };

  return (
    <div className="admin" ref={rootRef}>
      <div className="admin-head">
        <h2 className="visually-hidden">{isAdmin ? 'Admin' : 'Moderation'}</h2>
        <p className="ryc-meta">
          {isAdmin
            ? 'Admin access. Changes here apply to the live court database.'
            : 'Moderator access. Review court suggestions, data corrections and reported photos.'}
        </p>
      </div>

      <Tabs
        id="admin-tabs"
        activeKey={current}
        onSelect={(key) => key && setActiveTab(key)}
        className="ryc-tabs admin-tabs"
        mountOnEnter
        unmountOnExit
      >
        {tabs.map((t) => (
          <Tab
            key={t.id}
            eventKey={t.id}
            title={(
              <>
                {t.label}
                {t.id === 'verifications' && verificationStats?.pending > 0 && (
                  <span className="ryc-num admin-tabs__count">
                    {verificationStats.pending}<span className="visually-hidden"> pending</span>
                  </span>
                )}
              </>
            )}
          >
            {panel(t.id)}
          </Tab>
        ))}
      </Tabs>
    </div>
  );
}
