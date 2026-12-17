import React, { useState } from 'react';
import Modal from 'react-bootstrap/Modal';
import Avatar, { avatarBackground } from './Avatar';
import './Profile.css';

// Stored per user as hex (the server validates the format), so these are data, not styling.
const PRESETS = [
  { start: '#2563eb', end: '#1e3a8a', name: 'Blue' },
  { start: '#e74c3c', end: '#c0392b', name: 'Red' },
  { start: '#2ecc71', end: '#27ae60', name: 'Green' },
  { start: '#f39c12', end: '#e67e22', name: 'Sunset' },
  { start: '#9b59b6', end: '#8e44ad', name: 'Purple' },
  { start: '#1abc9c', end: '#16a085', name: 'Turquoise' },
  { start: '#34495e', end: '#2c3e50', name: 'Slate' },
  { start: '#e91e63', end: '#ad1457', name: 'Pink' },
];

const initialColors = (user) => ({
  start: user?.avatar_colors?.start || PRESETS[0].start,
  end: user?.avatar_colors?.end || PRESETS[0].end,
});

// onColorChange(colors) resolves to true on success; the dialog stays open on failure.
export default function AvatarColorPicker({ user, onColorChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [colors, setColors] = useState(() => initialColors(user));
  const [saving, setSaving] = useState(false);

  const open = () => {
    setColors(initialColors(user));
    setIsOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    const ok = await onColorChange(colors);
    setSaving(false);
    if (ok) setIsOpen(false);
  };

  return (
    <div className="pf-avatar-row">
      <Avatar username={user?.username} colors={user?.avatar_colors} size={64} />
      <button type="button" className="ryc-btn ryc-btn--secondary" onClick={open}>
        <i className="bi bi-palette" aria-hidden="true" />
        Customize colours
      </button>

      <Modal show={isOpen} onHide={() => setIsOpen(false)} centered aria-labelledby="avatar-picker-title">
        <Modal.Header closeButton>
          <Modal.Title id="avatar-picker-title" as="h2" className="h5">Customize avatar colours</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="pf-picker__preview">
            <Avatar username={user?.username} colors={colors} size={88} />
          </div>

          <fieldset className="pf-picker__group">
            <legend>Presets</legend>
            <div className="pf-presets">
              {PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset.name}
                  className="pf-preset"
                  aria-pressed={colors.start === preset.start && colors.end === preset.end}
                  onClick={() => setColors({ start: preset.start, end: preset.end })}
                >
                  <span className="pf-preset__swatch" style={{ background: avatarBackground(preset) }} aria-hidden="true" />
                  {preset.name}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="pf-picker__group">
            <legend>Custom</legend>
            <div className="pf-row">
              <div className="ryc-field">
                <label className="ryc-label" htmlFor="avatar-color-start">Primary colour</label>
                <input
                  id="avatar-color-start"
                  type="color"
                  className="pf-color"
                  value={colors.start}
                  onChange={(e) => setColors((c) => ({ ...c, start: e.target.value }))}
                />
              </div>
              <div className="ryc-field">
                <label className="ryc-label" htmlFor="avatar-color-end">Secondary colour</label>
                <input
                  id="avatar-color-end"
                  type="color"
                  className="pf-color"
                  value={colors.end}
                  onChange={(e) => setColors((c) => ({ ...c, end: e.target.value }))}
                />
              </div>
            </div>
          </fieldset>
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="ryc-btn ryc-btn--secondary" onClick={() => setIsOpen(false)} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="ryc-btn ryc-btn--primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save colours'}
          </button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
