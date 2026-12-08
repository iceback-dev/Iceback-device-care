import { PROBLEMS, PROBLEM_MAP, problemsFor } from './knowledge.js';
import { zipFiles } from './zip.js';

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

export function resolveProblem({ problemId, category, text }) {
  if (problemId && PROBLEM_MAP[problemId]) {
    return { problem: PROBLEM_MAP[problemId], matchedBy: 'selected' };
  }
  const hay = String(text || '').toLowerCase().trim();
  if (!hay) return { problem: null, matchedBy: 'none' };

  let best = null;
  let bestScore = 0;
  for (const problem of problemsFor(category)) {
    let score = 0;
    for (const keyword of problem.keywords || []) {
      if (hay.includes(keyword.toLowerCase())) score += keyword.includes(' ') ? 3 : 2;
    }
    if (hay.includes(problem.title.toLowerCase())) score += 4;
    if (score > bestScore) {
      best = problem;
      bestScore = score;
    }
  }
  return best ? { problem: best, matchedBy: 'keywords' } : { problem: null, matchedBy: 'none' };
}

function buildWarnings(problem, category) {
  const warnings = [];
  if (problem.risk === 'high') {
    warnings.push('Back up your data before running the repair steps. High-risk repairs can erase local files.');
  }
  if (['frp_locked', 'screen_lock', 'google_account'].includes(problem.id)) {
    warnings.push('ICEBACK never reads, reveals or bypasses passwords, PINs, patterns or account credentials. Only official ownership verification is supported.');
  }
  if (category === 'android') {
    warnings.push('Android commands use ADB. Enable USB debugging yourself; nothing runs without your confirmation.');
  }
  if (category === 'iphone') {
    warnings.push('iOS does not allow remote shell access. The bundle contains on-device steps and official Apple links only.');
  }
  return warnings;
}

export function diagnose(input) {
  const category = input.category || 'android';
  const answers = input.answers || {};
  const { problem, matchedBy } = resolveProblem({
    problemId: input.problemId,
    category,
    text: input.text,
  });

  if (!problem) {
    return {
      matched: false,
      suggestions: problemsFor(category).map((p) => ({ id: p.id, title: p.title, risk: p.risk })),
    };
  }

  const scored = problem.causes.map((cause) => ({ ...cause, score: cause.weight ?? 20 }));
  const byKey = Object.fromEntries(scored.map((c) => [c.key, c]));

  for (const [questionId, value] of Object.entries(answers)) {
    const question = (problem.questions || []).find((q) => q.id === questionId);
    if (!question) continue;
    const option = (question.options || []).find((o) => o.value === value);
    if (!option) continue;
    for (const [key, delta] of Object.entries(option.weights || {})) {
      if (byKey[key]) byKey[key].score += delta * 6;
    }
  }

  const total = scored.reduce((sum, c) => sum + Math.max(0, c.score), 0) || 1;
  const causes = scored
    .map((c) => ({
      key: c.key,
      title: c.title,
      detail: c.detail,
      confidence: clamp((Math.max(0, c.score) / total) * 100),
    }))
    .sort((a, b) => b.confidence - a.confidence)
    .map((c, index) => ({ ...c, rank: index + 1 }));

  const questionCount = (problem.questions || []).length;
  const answeredCount = Object.keys(answers).filter((k) => questionCount && (problem.questions || []).some((q) => q.id === k)).length;
  const coverage = questionCount ? answeredCount / questionCount : 1;
  const confidence = clamp((causes[0]?.confidence || 0) * 0.75 + coverage * 25);

  return {
    matched: true,
    matchedBy,
    confidence,
    problem: { id: problem.id, title: problem.title, risk: problem.risk },
    device: {
      category,
      brand: input.brand || null,
      model: input.model || null,
      osVersion: input.osVersion || null,
    },
    answers,
    causes,
    steps: problem.steps,
    commands: (problem.scripts?.[category] || []).filter(Boolean),
    escalate: problem.escalate,
    warnings: buildWarnings(problem, category),
    generatedAt: new Date().toISOString(),
  };
}

function header(diagnosis, comment = '#') {
  const d = diagnosis.device;
  return [
    `${comment} ICEBACK DEVICE CARE — generated fix bundle`,
    `${comment} Problem: ${diagnosis.problem.title} (${diagnosis.problem.id})`,
    `${comment} Device: ${[d.brand, d.model, d.osVersion].filter(Boolean).join(' ') || d.category}`,
    `${comment} Generated: ${diagnosis.generatedAt}`,
    `${comment} Confidence: ${diagnosis.confidence}%   Risk: ${diagnosis.problem.risk}`,
    `${comment} Run the steps in README.txt first. This script only performs the actions listed above.`,
    '',
  ].join('\n');
}

export function buildFixScript(diagnosis) {
  const { category, commands } = diagnosis;
  if (category === 'windows') {
    return [
      header(diagnosis),
      '$ErrorActionPreference = "Continue"',
      'Write-Host "ICEBACK fix bundle starting..." -ForegroundColor Green',
      'if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {',
      '  Write-Host "Tip: run this script as Administrator for service and system repairs." -ForegroundColor Yellow',
      '}',
      '',
      ...commands,
      '',
      'Write-Host "ICEBACK: script finished. Restart the device and re-run the diagnosis if the problem remains."',
    ].join('\n');
  }

  const lines = ['#!/usr/bin/env bash', header(diagnosis), 'set -u'];
  if (category === 'android') {
    lines.push(
      'if ! command -v adb >/dev/null 2>&1; then',
      '  echo "adb was not found. Install Android Platform Tools and enable USB debugging first."',
      '  exit 1',
      'fi',
      'adb devices'
    );
  }
  if (category === 'macbook') {
    lines.push('echo "Some steps require your admin password (sudo)."');
  }
  lines.push(...commands);
  lines.push('', 'echo "ICEBACK: finished. Re-test the device and record the result in your report."');
  return lines.join('\n');
}

export function renderReport(diagnosis, customer) {
  const lines = [];
  lines.push('ICEBACK DEVICE CARE - DIAGNOSTIC REPORT');
  lines.push('='.repeat(46));
  lines.push(`Customer: ${customer?.name || 'ICEBACK customer'}`);
  if (customer?.license) lines.push(`License: ${customer.license}`);
  lines.push(`Generated: ${diagnosis.generatedAt}`);
  lines.push(
    `Device: ${[diagnosis.device.brand, diagnosis.device.model, diagnosis.device.osVersion].filter(Boolean).join(' ') || diagnosis.device.category}`
  );
  lines.push(`Reported problem: ${diagnosis.problem.title}`);
  lines.push(`Overall confidence: ${diagnosis.confidence}%   Risk level: ${diagnosis.problem.risk}`);
  lines.push('');
  lines.push('LIKELY CAUSES (ranked)');
  diagnosis.causes.forEach((c) => {
    lines.push(`  ${c.rank}. ${c.title} - ${c.confidence}%`);
    lines.push(`     ${c.detail}`);
  });
  lines.push('');
  lines.push('REPAIR PLAN');
  diagnosis.steps.forEach((step, index) => {
    lines.push(`  ${index + 1}. ${step.title}`);
    lines.push(`     ${step.detail}`);
  });
  lines.push('');
  lines.push(`COMMANDS (${diagnosis.device.category})`);
  if (diagnosis.commands.length) {
    diagnosis.commands.forEach((command) => lines.push(`  ${command}`));
  } else {
    lines.push('  No automated commands for this platform. Follow the on-device steps above.');
  }
  lines.push('');
  lines.push('WHEN TO ESCALATE');
  lines.push(`  ${diagnosis.escalate || 'Escalate if the problem remains after the plan above.'}`);
  lines.push('');
  lines.push('SECURITY');
  diagnosis.warnings.forEach((warning) => lines.push(`  - ${warning}`));
  lines.push('');
  lines.push('Generated by ICEBACK DEVICE CARE. No password, PIN or account credential is ever collected.');
  return lines.join('\n');
}

export function buildBundle(diagnosis, customer) {
  const platform = diagnosis.device.category;
  const scriptName =
    platform === 'windows' ? 'run-fix.ps1' : platform === 'iphone' ? 'run-fix.command' : 'run-fix.sh';
  const files = [
    { name: 'README.txt', data: renderReport(diagnosis, customer) },
    { name: scriptName, data: buildFixScript(diagnosis) },
    {
      name: 'manifest.json',
      data: JSON.stringify(
        {
          product: 'ICEBACK DEVICE CARE',
          problem: diagnosis.problem,
          device: diagnosis.device,
          confidence: diagnosis.confidence,
          causes: diagnosis.causes,
          generatedAt: diagnosis.generatedAt,
        },
        null,
        2
      ),
    },
  ];
  if (platform === 'android') {
    files.push({ name: 'collect-device-info.sh', data: androidCollector() });
  }
  return {
    name: `iceback-${diagnosis.problem.id}-${Date.now()}.zip`,
    buffer: zipFiles(files),
  };
}

function androidCollector() {
  return [
    '#!/usr/bin/env bash',
    '# ICEBACK collector: reads device state only. It changes nothing.',
    'adb shell getprop ro.product.manufacturer',
    'adb shell getprop ro.product.model',
    'adb shell getprop ro.build.version.release',
    'adb shell df -h /data',
    'adb shell dumpsys battery | grep -E "level|health|status"',
    '',
  ].join('\n');
}

/** Guided full-system check: every subsystem we can test, with the real test to run. */
export function fullCheck(category) {
  return {
    category,
    items: problemsFor(category).map((p) => ({
      id: p.id,
      title: p.title,
      risk: p.risk,
      test: p.steps[0]?.title || 'Inspect the device',
      detail: p.steps[0]?.detail || '',
    })),
  };
}
