import { Router } from 'express';
import { all, get, run, id, now, json, parse, audit } from '../db.js';
import { requireUser } from '../auth.js';

const GUIDES = {
  sim: {
    title: 'SIM detection troubleshooting',
    steps: [
      'Power the phone off, remove the SIM tray, check the card for scratches and reseat it squarely.',
      'Try the SIM in another phone. If it works there, the fault is the phone or tray.',
      'Clean the contacts with a dry lint-free cloth — never with liquid or metal.',
      'Settings > About phone > SIM status: "Not inserted" with a known-good SIM means the reader needs service.',
      'A carrier-locked phone rejects another network\'s SIM; check the lock status with your carrier.',
    ],
  },
  signal: {
    title: 'Signal troubleshooting',
    steps: [
      'Check the carrier outage status for your area before touching settings.',
      'Toggle airplane mode for 10 seconds, then off.',
      'Settings > Network > Mobile network > Network operators: select your carrier manually.',
      'Set the preferred network type to 4G/LTE (or 3G only where 4G coverage is weak) and test.',
      'A signal that appears only near a window points to coverage, not a phone fault.',
    ],
  },
  data: {
    title: 'Mobile data troubleshooting',
    steps: [
      'Confirm mobile data is on and the correct SIM is selected for data.',
      'Check the data balance with the carrier — a zero balance looks exactly like a fault.',
      'Reset the APN to the carrier default (Settings > Mobile network > Access Point Names > Reset).',
      'Toggle data roaming only if you are outside your home network.',
      'Restart the phone, then test data with the browser in safe mode to rule out an app VPN.',
    ],
  },
  apn: {
    title: 'APN configuration guidance',
    steps: [
      'Open Settings > Mobile network > Access Point Names and note the current APN name.',
      'Ask the carrier for the exact APN, username and password for your plan — do not copy another carrier\'s values.',
      'Create a new APN with those values, save, then select it.',
      'Reboot and test. If data still fails, delete the extra APN so only the carrier one remains.',
      'ICEBACK never changes APN settings for you; every change is made by you on the device.',
    ],
  },
  wifi: {
    title: 'Wi-Fi diagnostics',
    steps: [
      'Forget the network and reconnect with the password entered fresh.',
      'Test a second device on the same network to separate router from phone.',
      'Set a static DNS (for example 1.1.1.1) only if DNS is proven to be the failing layer.',
      'Router: reboot, then check that the 2.4 GHz band is enabled for older devices.',
      'If only one band fails, the phone antenna is suspect; if all bands fail on all devices, it is the router.',
    ],
  },
  carrier: {
    title: 'Carrier compatibility',
    steps: [
      'Match the phone model code to the bands your carrier uses (for example B3/B7/B20 for many African networks).',
      'An imported model can be missing a band your carrier uses for 4G, leaving only 3G.',
      'Check VoLTE support per model — a phone without the carrier\'s VoLTE profile drops to 3G for calls.',
      'Ask the carrier to confirm the device IMEI is provisioned on the network.',
    ],
  },
};

const ISSUES = ['sim', 'signal', 'data', 'apn', 'wifi', 'carrier'];

const QUESTIONS = {
  sim: [
    { id: 'other_phone', question: 'Does the same SIM work in another phone?', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'untested', label: 'Not tested' }] },
    { id: 'reseated', question: 'Have you reseated the SIM tray?', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
  ],
  signal: [
    { id: 'area', question: 'Do other phones on the same carrier have signal nearby?', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'unsure', label: 'Not sure' }] },
    { id: 'recent', question: 'Did it start after an update, drop or water contact?', options: [{ value: 'update', label: 'After an update' }, { value: 'damage', label: 'After a drop or water' }, { value: 'nothing', label: 'Nothing happened' }] },
  ],
  data: [
    { id: 'balance', question: 'Is there an active data bundle on the SIM?', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'unsure', label: 'Not sure' }] },
    { id: 'wifi', question: 'Does Wi-Fi work on the same phone?', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
  ],
  apn: [
    { id: 'edited', question: 'Has the APN ever been edited manually?', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'unsure', label: 'Not sure' }] },
  ],
  wifi: [
    { id: 'other_device', question: 'Do other devices work on the same Wi-Fi?', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
    { id: 'bands', question: 'Does the phone see any other networks at all?', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
  ],
  carrier: [
    { id: 'imported', question: 'Was the phone bought in another country?', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'unsure', label: 'Not sure' }] },
  ],
};

export default function networkRoutes() {
  const router = Router();

  router.get('/network/guides', requireUser, (req, res) => {
    res.json({
      guides: ISSUES.map((issue) => ({ issue, ...GUIDES[issue], questions: QUESTIONS[issue] })),
    });
  });

  router.get('/network/history', requireUser, (req, res) => {
    const rows = all(
      'SELECT id, device_id, issue, report, consent, created_at FROM network_diagnostics WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      req.ctx.user.id
    );
    res.json({
      diagnostics: rows.map((row) => ({
        id: row.id,
        device_id: row.device_id,
        issue: row.issue,
        consent: Boolean(row.consent),
        summary: parse(row.report, {})?.summary || null,
        created_at: row.created_at,
      })),
    });
  });

  router.post('/network/diagnose', requireUser, (req, res) => {
    const body = req.body || {};
    const issue = ISSUES.includes(body.issue) ? body.issue : null;
    if (!issue) return res.status(400).json({ error: 'Choose the network problem to diagnose.' });
    const answers = body.answers || {};
    const device = body.device_id
      ? get('SELECT * FROM devices WHERE id = ? AND user_id = ?', body.device_id, req.ctx.user.id)
      : null;

    const findings = [];
    let likely = 'configuration';
    if (issue === 'sim' && answers.other_phone === 'yes') {
      likely = 'phone-side (tray or reader)';
      findings.push('The SIM works in another phone, so the card is healthy and the fault is on this phone.');
    }
    if (issue === 'sim' && answers.other_phone === 'no') {
      likely = 'SIM or carrier provisioning';
      findings.push('The SIM fails in another phone too — request a SIM swap from the carrier.');
    }
    if (issue === 'signal' && answers.area === 'yes') {
      likely = 'phone-side radio or settings';
      findings.push('Other phones on the same carrier have signal, so coverage is not the cause.');
    }
    if (issue === 'signal' && answers.area === 'no') {
      likely = 'carrier coverage or outage';
      findings.push('No nearby device has signal — check the carrier outage page before any repair.');
    }
    if (issue === 'data' && answers.balance === 'no') {
      likely = 'carrier data bundle';
      findings.push('Without an active bundle mobile data cannot work; top up first.');
    }
    if (issue === 'wifi' && answers.other_device === 'no') {
      likely = 'router or internet line';
      findings.push('No device works on that Wi-Fi, so the router or line is the fault.');
    }
    if (issue === 'wifi' && answers.other_device === 'yes' && answers.bands === 'no') {
      likely = 'phone Wi-Fi antenna or driver';
      findings.push('Other devices work but this phone sees no networks — suspect the Wi-Fi module or driver.');
    }
    if (issue === 'carrier' && answers.imported === 'yes') {
      likely = 'band mismatch on an imported model';
      findings.push('An imported model can lack the bands your carrier uses for 4G.');
    }
    if (findings.length === 0) findings.push('No decisive answer yet — run the guide steps and answer the questions again.');

    const report = {
      issue,
      device: device ? { id: device.id, label: device.label, brand: device.brand, model: device.model } : null,
      summary: `${GUIDES[issue].title}: most likely ${likely}.`,
      likely_cause: likely,
      findings,
      steps: GUIDES[issue].steps,
      consent_required: true,
      note: 'ICEBACK never changes APN, radio or network settings on your device. Every change below is applied by you, on the device, after you approve it.',
      generated_at: new Date().toISOString(),
    };

    const diagId = id();
    run(
      'INSERT INTO network_diagnostics (id, user_id, device_id, issue, answers, report, consent, created_at) VALUES (?,?,?,?,?,?,?,?)',
      diagId,
      req.ctx.user.id,
      device ? device.id : null,
      issue,
      json(answers),
      json(report),
      body.consent ? 1 : 0,
      now()
    );
    audit(req.ctx.user.id, 'network.diagnose', { issue, diagId });
    return res.json({ id: diagId, ...report });
  });

  return router;
}
