const fs = require('fs/promises');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Without Supabase env vars, photos go to server/uploads (served at /uploads by index.js).
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const useSupabase = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

let client = null;

// Created on first use so the server can boot without Supabase env vars.
function getClient() {
  if (!client) client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  return client;
}

// Absolute file for a /uploads/... path, or null if it is not one or escapes the folder.
function localFileFromUrl(url) {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return null;
  const file = path.resolve(UPLOADS_DIR, decodeURIComponent(url.slice('/uploads/'.length)));
  return file.startsWith(UPLOADS_DIR + path.sep) ? file : null;
}

async function uploadFile(fileBuffer, bucket, filePath, contentType) {
  try {
    if (!useSupabase()) {
      const file = localFileFromUrl(`/uploads/${filePath}`);
      if (!file) throw new Error('Invalid upload path');
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, fileBuffer, { flag: 'wx' }); // like upsert: false
      return { data: { path: filePath }, error: null };
    }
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
  if (!useSupabase()) return `/uploads/${filePath}`;
  return getClient().storage.from(bucket).getPublicUrl(filePath).data.publicUrl;
}

// Object path inside the bucket for a public URL, or null for legacy /uploads paths.
function storagePathFromUrl(bucket, url) {
  if (typeof url !== 'string') return null;
  const marker = `/object/public/${bucket}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
}

// Best-effort removal of Supabase objects and local /uploads files; logs failures, never throws.
async function deleteFiles(bucket, urls) {
  await Promise.all(urls.map(localFileFromUrl).filter(Boolean).map(file =>
    fs.unlink(file).catch(err => { if (err.code !== 'ENOENT') console.error('Local delete error:', err); })));

  const paths = urls.map(u => storagePathFromUrl(bucket, u)).filter(Boolean);
  if (paths.length === 0) return;
  if (!useSupabase()) return console.error('Supabase storage is not configured; kept', paths.length, 'object(s)');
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

module.exports = { uploadFile, getPublicUrl, storagePathFromUrl, localFileFromUrl, deleteFiles, deletePhotoFiles };
