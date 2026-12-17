import React from 'react';
import { Link } from 'react-router-dom';
import Dropdown from 'react-bootstrap/Dropdown';
import { useAuth } from '../../context/AuthContext';
import './Login.css';

const ITEMS = [
  { to: '/profile', icon: 'bi-person', label: 'Profile' },
  { to: '/profile?section=settings', icon: 'bi-gear', label: 'Account settings' },
  { to: '/profile?section=ratings', icon: 'bi-star', label: 'Your ratings' },
  { to: '/profile?section=saved', icon: 'bi-bookmark', label: 'Saved courts' },
  { to: '/profile?section=suggestions', icon: 'bi-lightbulb', label: 'My suggestions' },
];
const ADMIN_ITEM = { to: '/profile?section=admin', icon: 'bi-shield-check', label: 'Admin panel' };

function avatarStyle(colors) {
  return colors?.start && colors?.end
    ? { background: `linear-gradient(135deg, ${colors.start}, ${colors.end})` }
    : undefined;
}

export default function UserMenu() {
  const { user, signOut, isModerator } = useAuth();
  const initial = user.username?.charAt(0).toUpperCase() || '?';

  return (
    <Dropdown align="end">
      <Dropdown.Toggle variant="link" className="ryc-user-toggle" aria-label={`Account menu for ${user.username}`}>
        <span className="ryc-avatar" style={avatarStyle(user.avatar_colors)} aria-hidden="true">{initial}</span>
        <span className="ryc-user-toggle__name">{user.username}</span>
      </Dropdown.Toggle>
      <Dropdown.Menu className="ryc-user-menu">
        <Dropdown.Header>
          Signed in as <strong>{user.username}</strong>
        </Dropdown.Header>
        {(isModerator ? [...ITEMS, ADMIN_ITEM] : ITEMS).map((item) => (
          <Dropdown.Item key={item.to} as={Link} to={item.to}>
            <i className={`bi ${item.icon}`} aria-hidden="true" /> {item.label}
          </Dropdown.Item>
        ))}
        <Dropdown.Divider />
        <Dropdown.Item as="button" onClick={signOut} className="ryc-user-menu__logout">
          <i className="bi bi-box-arrow-right" aria-hidden="true" /> Log out
        </Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown>
  );
}
