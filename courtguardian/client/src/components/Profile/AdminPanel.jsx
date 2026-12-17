import React, { useState } from 'react';
import { Tab, Tabs } from 'react-bootstrap';
import { useAuth } from '../../context/AuthContext';
import DiscoverCourts from '../Discovery/DiscoverCourts';
import SuggestionsTab from '../Admin/SuggestionsTab';
import VerificationsTab from '../Admin/VerificationsTab';
import CourtsTab from '../Admin/CourtsTab';
import JobMonitor from '../Admin/JobMonitor';
import StatsTab from '../Admin/StatsTab';
import useVerificationStats from '../Admin/useVerificationStats';
import '../Admin/Admin.css';

// adminOnly tabs call requireAdmin routes; the rest are requireModerator.
const TABS = [
  { id: 'discovery', label: 'Court discovery', icon: 'bi-globe', adminOnly: true },
  { id: 'suggestions', label: 'Suggestions', icon: 'bi-lightbulb' },
  { id: 'verifications', label: 'Verify data', icon: 'bi-check2-square' },
  { id: 'management', label: 'Courts', icon: 'bi-database', adminOnly: true },
  { id: 'jobs', label: 'Background jobs', icon: 'bi-gear', adminOnly: true },
  { id: 'stats', label: 'Statistics', icon: 'bi-bar-chart', adminOnly: true },
];

export default function AdminPanel({ user }) {
  const auth = useAuth();
  // The prop covers the gap until App.js reads the user from AuthContext; the server re-checks roles anyway.
  const isAdmin = auth.isAdmin || user?.role === 'admin';
  const tabs = TABS.filter((t) => isAdmin || !t.adminOnly);
  const [activeTab, setActiveTab] = useState(tabs[0].id);
  const { stats: verificationStats, onReviewed } = useVerificationStats();
  const current = tabs.some((t) => t.id === activeTab) ? activeTab : tabs[0].id;

  const panel = (tabId) => {
    switch (tabId) {
      case 'discovery':
        return (
          <>
            <h3 className="admin-tab__title">Court discovery</h3>
            <DiscoverCourts />
          </>
        );
      case 'suggestions': return <SuggestionsTab />;
      case 'verifications': return <VerificationsTab stats={verificationStats} onReviewed={onReviewed} />;
      case 'management': return <CourtsTab />;
      case 'jobs': return <JobMonitor />;
      case 'stats': return <StatsTab />;
      default: return null;
    }
  };

  return (
    <div className="admin">
      <div className="admin-banner" role="note">
        <i className="bi bi-shield-exclamation" aria-hidden="true" />
        <div>
          <h2 className="admin-banner__title">{isAdmin ? 'Admin panel' : 'Moderator panel'}</h2>
          <p className="admin-banner__text">
            {isAdmin
              ? 'You have admin privileges. Use these tools responsibly to manage courts and review user suggestions.'
              : 'You can review court suggestions and data corrections submitted by users.'}
          </p>
        </div>
      </div>

      <Tabs
        id="admin-tabs"
        activeKey={current}
        onSelect={(key) => key && setActiveTab(key)}
        className="admin-tabs"
        mountOnEnter
        unmountOnExit
      >
        {tabs.map((t) => (
          <Tab
            key={t.id}
            eventKey={t.id}
            title={(
              <>
                <i className={`bi ${t.icon}`} aria-hidden="true" /> {t.label}
                {t.id === 'verifications' && verificationStats?.pending > 0 && (
                  <span className="admin-tabs__count">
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
