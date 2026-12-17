import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import './Photos.css';

const MAX_BYTES = 5 * 1024 * 1024;
const fileKey = (file) => `${file.name}-${file.size}-${file.lastModified}`;

// Uncontrolled: the parent remounts it (via `key`) to clear the selection.
export default function ReviewPhotoUpload({ onPhotosSelected, maxPhotos = 3 }) {
  const [items, setItems] = useState([]); // [{ file, url }]
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => () => itemsRef.current.forEach((item) => URL.revokeObjectURL(item.url)), []);

  const update = useCallback((next) => {
    setItems(next);
    onPhotosSelected?.(next.map((item) => item.file));
  }, [onPhotosSelected]);

  const onDrop = useCallback((accepted) => {
    const room = maxPhotos - itemsRef.current.length;
    if (!accepted?.length || room <= 0) return;
    const added = accepted.slice(0, room).map((file) => ({ file, url: URL.createObjectURL(file) }));
    update([...itemsRef.current, ...added]);
  }, [maxPhotos, update]);

  const remove = (target) => {
    URL.revokeObjectURL(target.url);
    update(items.filter((item) => item !== target));
  };

  const clear = () => {
    items.forEach((item) => URL.revokeObjectURL(item.url));
    update([]);
  };

  const full = items.length >= maxPhotos;
  const { getRootProps, getInputProps, isDragActive, isDragReject, fileRejections } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpeg', '.jpg', '.png', '.webp'] },
    maxFiles: maxPhotos,
    maxSize: MAX_BYTES,
    disabled: full,
  });

  return (
    <div className="review-upload">
      {!full && (
        <div
          {...getRootProps({
            className: `review-upload__drop${isDragActive ? ' is-active' : ''}${isDragReject ? ' is-reject' : ''}`,
            role: 'button',
            'aria-label': `Add up to ${maxPhotos} photos`,
          })}
        >
          <input {...getInputProps()} />
          <i className="bi bi-camera review-upload__icon" aria-hidden="true" />
          <strong>{isDragActive ? (isDragReject ? 'Some files are not supported' : 'Drop photos here') : 'Add photos'}</strong>
          <small>Up to {maxPhotos} · JPEG, PNG or WebP · 5 MB each · photos of this court only</small>
        </div>
      )}

      {items.length > 0 && (
        <div className="review-upload__preview">
          <div className="review-upload__preview-head">
            <span>{items.length} of {maxPhotos} selected</span>
            <button type="button" className="ryc-btn ryc-btn--ghost" onClick={clear}>Clear all</button>
          </div>
          <ul className="review-upload__grid">
            {items.map((item, i) => (
              <li key={fileKey(item.file)} className="review-upload__item">
                <img src={item.url} alt={`Selected upload ${i + 1}`} />
                <button type="button" className="photo-remove" onClick={() => remove(item)} aria-label={`Remove selected photo ${i + 1}`}>
                  <i className="bi bi-x" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {fileRejections.length > 0 && (
        <div className="review-upload__errors" role="alert">
          <p>Some files could not be added:</p>
          <ul>
            {fileRejections.map(({ file, errors }) => (
              <li key={fileKey(file)}>{file.name}: {errors.map((e) => e.message).join(', ')}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
