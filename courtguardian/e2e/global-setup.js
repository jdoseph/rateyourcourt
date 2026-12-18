// Creates courtguardian_test_e2e, starts the API on 5401 and the production client build on 5402.
// The returned function is Playwright's teardown: it stops both and drops the database.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { API_PORT, CLIENT_PORT, DB_URL, DB_NAME } = require('./env');

const ROOT = path.join(__dirname, '..');
const SERVER = path.join(ROOT, 'server');
const CLIENT = path.join(ROOT, 'client');
const BUILD = path.join(__dirname, process.env.E2E_DB ? `.build-${process.env.E2E_DB}` : '.build');
const UPLOADS = path.join(SERVER, 'uploads');
const LOGS = path.join(__dirname, '.logs'); // api.log / web.log from the last run

// Never fall back to server/.env for anything that reaches a real service.
const SERVER_ENV = {
  ...process.env,
  DATABASE_URL: DB_URL,
  SUPABASE_DB_URL: '',
  PORT: String(API_PORT),
  JWT_SECRET: 'e2e-secret',
  REDIS_URL: '',
  REDIS_PUBLIC_URL: '',
  SUPABASE_URL: '',
  SUPABASE_SERVICE_ROLE_KEY: '',
  GOOGLE_PLACES_API_KEY: '',
  GOOGLE_CLIENT_ID: '',
  ENABLE_SCHEDULER: '',
  CLIENT_ORIGIN: `http://localhost:${CLIENT_PORT}`,
};

const listFiles = (dir) => (fs.existsSync(dir)
  ? fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)).filter((f) => fs.statSync(f).isFile())
  : []);


// Builds once; rebuilds only when client sources are newer than the build.
function buildClient() {
  const stamp = path.join(BUILD, 'index.html');
  const sources = [path.join(CLIENT, 'src'), path.join(CLIENT, 'public'), path.join(CLIENT, 'package.json')];
  const newest = Math.max(...sources.flatMap((s) => (fs.statSync(s).isDirectory() ? listFiles(s) : [s])).map((f) => fs.statSync(f).mtimeMs));
  if (fs.existsSync(stamp) && fs.statSync(stamp).mtimeMs > newest) return;
  console.log('[e2e] building client…');
  execFileSync('npx', ['react-scripts', 'build'], {
    cwd: CLIENT,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      BUILD_PATH: BUILD,
      REACT_APP_API_URL: `http://localhost:${API_PORT}/api`,
      REACT_APP_GOOGLE_CLIENT_ID: '',
      GENERATE_SOURCEMAP: 'false',
      BROWSERSLIST_IGNORE_OLD_DATA: '1',
      CI: 'false', // CRA treats lint warnings as errors when CI=true
    },
  });
}

async function waitFor(url, child, name) {
  for (let i = 0; i < 300; i++) {
    if (child.exitCode !== null) throw new Error(`${name} exited with code ${child.exitCode}`);
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`${name} did not start: ${url}`);
}

function start(name, args, options) {
  const child = spawn(process.execPath, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const log = fs.createWriteStream(path.join(LOGS, `${name}.log`));
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  return child;
}

function dropDb() {
  // migrate.js reset is guarded to local courtguardian_test* databases; drop with the same pg the server uses.
  const script = `const { Client } = require('pg');
    const c = new Client({ connectionString: ${JSON.stringify(DB_URL.replace(/\/[^/]+$/, '/postgres'))} });
    c.connect().then(() => c.query('DROP DATABASE IF EXISTS ${DB_NAME} WITH (FORCE)')).finally(() => c.end());`;
  execFileSync(process.execPath, ['-e', script], { cwd: SERVER, stdio: 'inherit' });
}

module.exports = async function globalSetup() {
  fs.mkdirSync(LOGS, { recursive: true });
  const uploadsBefore = new Set(listFiles(UPLOADS));

  execFileSync(process.execPath, ['db/migrate.js', 'reset'], { cwd: SERVER, env: SERVER_ENV, stdio: ['ignore', 'ignore', 'inherit'] });
  buildClient();

  const api = start('api', ['index.js'], { cwd: SERVER, env: SERVER_ENV });
  const web = start('web', [path.join(__dirname, 'serve.js'), BUILD, String(CLIENT_PORT)], { cwd: __dirname });
  const stop = () => { api.kill(); web.kill(); };
  try {
    await waitFor(`http://localhost:${API_PORT}/api/courts?limit=1`, api, 'api');
    await waitFor(`http://localhost:${CLIENT_PORT}/`, web, 'client');
  } catch (err) {
    stop();
    throw err;
  }

  return async function teardown() {
    stop();
    dropDb();
    // Photos uploaded during the run land in server/uploads (tracked by git); remove only the new ones.
    for (const f of listFiles(UPLOADS)) if (!uploadsBefore.has(f)) fs.unlinkSync(f);
  };
};
