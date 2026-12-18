import React from 'react';
import { Link } from 'react-router-dom';
import Dropdown from 'react-bootstrap/Dropdown';
import { useAuth } from '../../context/AuthContext';
import './Login.css';

const ITEMS = [
  { to: '/profile', label: 'Profile' },
  { to: '/profile?section=settings', label: 'Account settings' },
  { to: '/profile?section=ratings', label: 'Your ratings' },
  { to: '/profile?section=saved', label: 'Saved courts' },
  { to: '/profile?section=suggestions', label: 'My suggestions' },
];
const ADMIN_ITEM = { to: '/profile?section=admin', label: 'Admin panel' };

export default function UserMenu() {
  const { user, signOut, isModerator } = useAuth();
  const initial = user.username?.charAt(0).toUpperCase() || '?';

  return (
    <Dropdown align="end">
      <Dropdown.Toggle variant="link" className="ryc-user-toggle" aria-label={`Account menu for ${user.username}`}>
        <span
          className="ryc-avatar"
          aria-hidden="true"
          style={user.avatar_colors?.start ? { background: user.avatar_colors.start, color: '#fff' } : undefined}
        >
          {initial}
        </span>
        <span className="ryc-user-toggle__name">{user.username}</span>
      </Dropdown.Toggle>
      <Dropdown.Menu className="ryc-user-menu">
        <Dropdown.Header>
          Signed in as <strong>{user.username}</strong>
        </Dropdown.Header>
        {(isModerator ? [...ITEMS, ADMIN_ITEM] : ITEMS).map((item) => (
          <Dropdown.Item key={item.to} as={Link} to={item.to}>
            {item.label}
          </Dropdown.Item>
        ))}
        <Dropdown.Divider />
        <Dropdown.Item as="button" onClick={signOut} className="ryc-user-menu__logout">
          Log out
        </Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown>
  );
}
