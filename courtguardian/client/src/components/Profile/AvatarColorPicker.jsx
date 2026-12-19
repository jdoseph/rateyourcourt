import React, { useState } from 'react';
import Avatar from './Avatar';
import './Profile.css';

// Stored per user as hex (the server validates the format), so these are data, not styling.
const PRESETS = [
  { color: '#2563eb', name: 'Blue' },
  { color: '#c0392b', name: 'Red' },
  { color: '#1d6b4f', name: 'Green' },
  { color: '#b45309', name: 'Amber' },
  { color: '#7c3aed', name: 'Purple' },
  { color: '#0f766e', name: 'Teal' },
  { color: '#334155', name: 'Slate' },
  { color: '#be185d', name: 'Pink' },
];

// onColorChange(colors) resolves to true on success. The avatar is flat, so start and end are the same colour.
export default function AvatarColorPicker({ user, onColorChange }) {
  const saved = user?.avatar_colors?.start || '';
  const [color, setColor] = useState(saved || PRESETS[0].color);
  const [saving, setSaving] = useState(false);
  const dirty = color !== (saved || PRESETS[0].color);

  const handleSave = async () => {
    setSaving(true);
    await onColorChange({ start: color, end: color });
    setSaving(false);
  };

  // Two grid children (field, actions) so it sits in a .pf-field-row like the other account fields.
  return (
    <>
      <fieldset className="pf-picker">
        <legend className="ryc-label">Avatar colour</legend>
        <div className="pf-swatches">
          <span className="pf-picker__preview"><Avatar username={user?.username} colors={{ start: color }} /></span>
          {PRESETS.map((preset) => (
            <button
              type="button"
              key={preset.name}
              className="pf-swatch"
              aria-label={preset.name}
              aria-pressed={color === preset.color}
              onClick={() => setColor(preset.color)}
            >
              <span style={{ background: preset.color }} aria-hidden="true" />
            </button>
          ))}
          <label className="pf-swatch pf-swatch--custom" data-on={!PRESETS.some((p) => p.color === color.toLowerCase()) || undefined}>
            <span className="visually-hidden">Custom colour</span>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
          </label>
        </div>
      </fieldset>
      <div className="pf-actions">
        {dirty && (
          <>
            <button type="button" className="ryc-btn" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save colour'}
            </button>
            <button type="button" className="ryc-btn ryc-btn--text" onClick={() => setColor(saved || PRESETS[0].color)} disabled={saving}>
              Cancel
            </button>
          </>
        )}
      </div>
    </>
  );
}
