#!/usr/bin/env node
/* global process, console, fetch, setTimeout, Buffer */
// Local SonarQube scan with the default rules ("Sonar way" gate, default profiles). See skill `sonar`.
//   node scripts/sonar-local.mjs          -> start SonarQube in docker if needed, scan, print the report
//   node scripts/sonar-local.mjs --report -> print the report of the last scan only
//   node scripts/sonar-local.mjs --stop   -> remove the container (its data goes with it)
// Exit code 1 when the quality gate fails or any open issue / security hotspot remains.
import { execFileSync } from 'node:child_process';

const CONTAINER = 'omega-sonar';
const IMAGE = 'sonarqube:community';
const PORT = 9001; // not 9000, which other local tools often take
const HOST = `http://127.0.0.1:${PORT}`;
const PROJECT = 'prapat-psm_assignment-omega-grit'; // same key as sonar-project.properties
const AUTH = 'Basic ' + Buffer.from('admin:admin').toString('base64'); // local-only throwaway server
const SCANNER = '@sonar/scan@5.1.0';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();

async function api(path, method = 'GET') {
  const res = await fetch(`${HOST}/api/${path}`, { method, headers: { Authorization: AUTH } });
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function startServer() {
  const state = docker('ps', '-a', '--filter', `name=^${CONTAINER}$`, '--format', '{{.State}}');
  if (!state) {
    console.log(`Starting ${IMAGE} on ${HOST} (first start pulls the image, ~1-2 min)...`);
    docker(
      'run',
      '-d',
      '--name',
      CONTAINER,
      '-p',
      `127.0.0.1:${PORT}:9000`,
      '-e',
      'SONAR_ES_BOOTSTRAP_CHECKS_DISABLE=true',
      IMAGE,
    );
  } else if (state !== 'running') {
    docker('start', CONTAINER);
  }
  for (let i = 0; i < 90; i++) {
    const status = await fetch(`${HOST}/api/system/status`)
      .then((r) => r.json())
      .catch(() => null);
    if (status?.status === 'UP') return;
    await sleep(2000);
  }
  throw new Error(`SonarQube did not come up; check: docker logs ${CONTAINER}`);
}

async function scan() {
  await api('user_tokens/revoke?name=sonar-local', 'POST');
  const { token } = await api(
    'user_tokens/generate?name=sonar-local&type=GLOBAL_ANALYSIS_TOKEN',
    'POST',
  );
  try {
    execFileSync(
      'npx',
      ['-y', SCANNER, `-Dsonar.host.url=${HOST}`, '-Dsonar.qualitygate.wait=true'],
      {
        stdio: ['ignore', 'ignore', 'inherit'],
        env: { ...process.env, SONAR_TOKEN: token },
      },
    );
  } catch {
    // A failed gate exits non-zero too; the report below says why.
  }
}

async function report() {
  const { projectStatus } = await api(`qualitygates/project_status?projectKey=${PROJECT}`);
  console.log(`\nQuality gate: ${projectStatus.status}`);
  for (const c of projectStatus.conditions ?? []) {
    console.log(
      `  ${c.status.padEnd(5)} ${c.metricKey} = ${c.actualValue} (limit ${c.comparator} ${c.errorThreshold})`,
    );
  }

  const issues = await api(
    `issues/search?componentKeys=${PROJECT}&issueStatuses=OPEN,CONFIRMED&ps=500`,
  );
  console.log(`\nOpen issues: ${issues.total}`);
  for (const i of issues.issues) {
    const file = i.component.split(':').slice(1).join(':');
    console.log(`  [${i.severity}] ${i.rule} ${file}:${i.line ?? '-'}  ${i.message}`);
  }

  const hotspots = await api(`hotspots/search?project=${PROJECT}&status=TO_REVIEW&ps=500`);
  console.log(`\nSecurity hotspots to review: ${hotspots.paging.total}`);
  for (const h of hotspots.hotspots) {
    const file = h.component.split(':').slice(1).join(':');
    console.log(`  ${h.ruleKey} ${file}:${h.line ?? '-'}  ${h.message}`);
  }

  const { component } = await api(
    `measures/component?component=${PROJECT}&metricKeys=coverage,duplicated_lines_density,ncloc`,
  );
  const m = Object.fromEntries(component.measures.map((x) => [x.metric, x.value]));
  console.log(
    `\nCoverage ${m.coverage ?? '-'}% · duplication ${m.duplicated_lines_density ?? '-'}% · ${m.ncloc} lines`,
  );
  console.log(`Details: ${HOST}/dashboard?id=${PROJECT} (admin / admin)`);

  const clean = projectStatus.status === 'OK' && issues.total === 0 && hotspots.paging.total === 0;
  process.exitCode = clean ? 0 : 1;
}

const arg = process.argv[2];
if (arg === '--stop') {
  docker('rm', '-f', CONTAINER);
  console.log(`Removed ${CONTAINER}`);
} else {
  await startServer();
  if (arg !== '--report') await scan();
  await report();
}
