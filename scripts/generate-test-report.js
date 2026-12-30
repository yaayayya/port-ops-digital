const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const rootDir = path.resolve(__dirname, '..');

function runNodeTestWithCoverage(label, cwd, testFiles) {
  console.log(`\n> Menjalankan pengujian aktual: ${label}`);
  const result = spawnSync(
    process.execPath,
    ['--test', '--experimental-test-coverage', '--test-reporter=spec', ...testFiles],
    { cwd, encoding: 'utf8' }
  );

  const output = `${result.stdout || ''}\n${result.stderr || ''}`;
  process.stdout.write(output);

  const extractNum = (regex) => {
    const m = output.match(regex);
    return m ? Number(m[1]) : 0;
  };
  const extractPct = (regex) => {
    const m = output.match(regex);
    return m ? Number(Number(m[1]).toFixed(2)) : 0;
  };

  const total = extractNum(/ℹ tests (\d+)/);
  const passed = extractNum(/ℹ pass (\d+)/);
  const failed = extractNum(/ℹ fail (\d+)/);
  const skipped = extractNum(/ℹ skipped (\d+)/);
  const lines = extractPct(/all files\s*\|\s*([\d.]+)/);
  const branches = extractPct(/all files\s*\|\s*[\d.]+\s*\|\s*([\d.]+)/);
  const functions = extractPct(/all files\s*\|\s*[\d.]+\s*\|\s*[\d.]+\s*\|\s*([\d.]+)/);

  return {
    ok: result.status === 0,
    suite: {
      name: label,
      runner: 'Node.js v22 built-in test runner (v8 coverage)',
      total,
      passed,
      failed,
      skipped,
      testFiles: testFiles.length,
      coverage: {
        statements: lines,
        branches,
        functions,
        lines,
      },
    },
  };
}

function main() {
  const be = runNodeTestWithCoverage(
    'Backend (Unit & Integration)',
    path.join(rootDir, 'backend'),
    ['tests/unit/semver.test.js', 'tests/unit/validatorsAndInsw.test.js', 'tests/integration/api.test.js']
  );

  const fe = runNodeTestWithCoverage(
    'Frontend (Unit & Integration)',
    path.join(rootDir, 'frontend'),
    ['tests/frontend.test.js']
  );

  const version = fs.readFileSync(path.join(rootDir, 'VERSION'), 'utf8').trim();
  const suites = [be.suite, fe.suite];

  const totalTests = suites.reduce((a, s) => a + s.total, 0);
  const passedTests = suites.reduce((a, s) => a + s.passed, 0);
  const failedTests = suites.reduce((a, s) => a + s.failed, 0);
  const skippedTests = suites.reduce((a, s) => a + s.skipped, 0);
  const avgLineCoveragePct = Number(
    (suites.reduce((a, s) => a + s.coverage.lines, 0) / suites.length).toFixed(2)
  );

  const report = {
    version,
    generatedAt: new Date().toISOString(),
    source: 'EKSEKUSI_AKTUAL_NODE_TEST_RUNNER',
    totals: {
      totalTests,
      passedTests,
      failedTests,
      skippedTests,
      averageLineCoveragePct: avgLineCoveragePct,
    },
    suites,
  };

  const jsonOut = path.join(rootDir, 'backend/reports/combined-test-report.json');
  fs.mkdirSync(path.dirname(jsonOut), { recursive: true });
  fs.writeFileSync(jsonOut, JSON.stringify(report, null, 2));

  const mdLines = [
    '# Laporan Hasil Pengujian Aktual',
    '',
    '> Dihasilkan otomatis dari eksekusi **aktual** `node --test --experimental-test-coverage` oleh `npm run test:report`.',
    '',
    `- **Versi Aplikasi (SemVer):** \`v${version}\``,
    `- **Waktu Eksekusi:** \`${report.generatedAt}\``,
    `- **Total Pengujian:** ${totalTests}`,
    `- **Berhasil:** ${passedTests}`,
    `- **Gagal:** ${failedTests}`,
    `- **Dilewati:** ${skippedTests}`,
    `- **Rata-rata Line Coverage:** ${avgLineCoveragePct}%`,
    '',
    '## Rincian per Suite',
    '',
    '| Suite | Runner | Total | Berhasil | Gagal | Dilewati | Lines | Branches | Functions |',
    '| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |',
    ...suites.map(
      (s) =>
        `| ${s.name} | ${s.runner} | ${s.total} | ${s.passed} | ${s.failed} | ${s.skipped} | ${s.coverage.lines}% | ${s.coverage.branches}% | ${s.coverage.functions}% |`
    ),
    '',
    '## Catatan Transparansi',
    '',
    '- Seluruh angka di atas diparsing langsung dari keluaran eksekusi aktual Node.js v22 test runner (`--experimental-test-coverage`).',
    '- Pengujian integrasi menggunakan **Mock API INSW lokal** karena kredensial dan dokumentasi resmi INSW belum tersedia.',
    '',
  ];

  const mdOut = path.join(rootDir, 'docs/LAPORAN_PENGUJIAN.md');
  fs.mkdirSync(path.dirname(mdOut), { recursive: true });
  fs.writeFileSync(mdOut, mdLines.join('\n'));

  console.log(`\n[REPORT] JSON disimpan di: ${jsonOut}`);
  console.log(`[REPORT] Markdown disimpan di: ${mdOut}`);

  if (!be.ok || !fe.ok || failedTests > 0) {
    process.exit(1);
  }
}

main();
