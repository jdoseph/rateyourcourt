const { createClient } = require('@supabase/supabase-js');

let client = null;

// Created on first use so the server can boot without Supabase env vars.
function getClient() {
  if (!client) {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Supabase storage is not configured');
    }
    client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  }
  return client;
}

async function uploadFile(fileBuffer, bucket, filePath, contentType) {
  try {
    const { data, error } = await getClient().storage
      .from(bucket)
      .upload(filePath, fileBuffer, { contentType, upsert: false });
    if (error) console.error('Supabase upload error:', error);
    return { data: error ? null : data, error: error || null };
  } catch (err) {
    console.error('Upload function error:', err);
    return { data: null, error: err };
  }
}

function getPublicUrl(bucket, filePath) {
  return getClient().storage.from(bucket).getPublicUrl(filePath).data.publicUrl;
}

// Object path inside the bucket for a public URL, or null for legacy /uploads paths.
function storagePathFromUrl(bucket, url) {
  if (typeof url !== 'string') return null;
  const marker = `/object/public/${bucket}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
}

// Best-effort removal; logs failures, never throws.
async function deleteFiles(bucket, urls) {
  const paths = urls.map(u => storagePathFromUrl(bucket, u)).filter(Boolean);
  if (paths.length === 0) return;
  try {
    const { error } = await getClient().storage.from(bucket).remove(paths);
    if (error) console.error('Supabase delete error:', error);
  } catch (err) {
    console.error('Delete function error:', err);
  }
}

// Removes the image and thumbnail objects of photo rows ({file_path, thumbnail_path}).
const deletePhotoFiles = (bucket, photos) =>
  deleteFiles(bucket, photos.flatMap(p => [p.file_path, p.thumbnail_path]));

module.exports = { uploadFile, getPublicUrl, storagePathFromUrl, deleteFiles, deletePhotoFiles };
