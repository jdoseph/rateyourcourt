import React, { useState } from 'react';
import { resolveMediaUrl } from '../../api';
import { StateBlock } from '../ui';
import PhotoLightbox from './PhotoLightbox';
import './Photos.css';

const COMPACT_COUNT = 4;

export default function PhotoGallery({ photos = [] }) {
  const [openIndex, setOpenIndex] = useState(null);
  const [showAll, setShowAll] = useState(false);

  if (!photos.length) {
    return <StateBlock variant="empty" title="No photos yet" message="Photos added to reviews show up here." />;
  }

  const visible = showAll ? photos : photos.slice(0, COMPACT_COUNT);
  const hidden = photos.length - COMPACT_COUNT;

  return (
    <div className="photo-gallery">
      <ul className="photo-gallery__grid">
        {visible.map((photo, i) => (
          <li key={`${photo.photo_type || 'court'}-${photo.id}`}>
            <button type="button" className="photo-thumb" onClick={() => setOpenIndex(i)} aria-label={`Open photo ${i + 1} of ${photos.length}`}>
              <img src={resolveMediaUrl(photo.thumbnail_url || photo.photo_url)} alt="" loading="lazy" />
            </button>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button type="button" className="ryc-btn ryc-btn--ghost" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer photos' : `Show ${hidden} more`}
        </button>
      )}
      <PhotoLightbox photos={photos} index={openIndex} onIndexChange={setOpenIndex} onClose={() => setOpenIndex(null)} />
    </div>
  );
}
