import { zipFiles } from './zip.js';

export const UPDATE_SOURCES = {
  Samsung: {
    portal: 'https://www.samsung.com/support/',
    tool: 'Samsung Smart Switch (official desktop app)',
    note: 'Samsung releases OTA updates per region and carrier. Smart Switch installs the latest official firmware for your exact model.',
  },
  Xiaomi: {
    portal: 'https://www.mi.com/global/support/',
    tool: 'Mi Flash / official Xiaomi updater',
    note: 'Use the official updater only. Region and carrier determine when an OTA reaches your device.',
  },
  Redmi: {
    portal: 'https://www.mi.com/global/support/',
    tool: 'Xiaomi official updater',
    note: 'Redmi devices update through Xiaomi channels. Check the model code under Settings > About phone.',
  },
  Tecno: {
    portal: 'https://www.tecno-mobile.com/',
    tool: 'Carlcare service app',
    note: 'Tecno publishes OTA updates and Carlcare support per region.',
  },
  Infinix: {
    portal: 'https://www.infinixmobility.com/',
    tool: 'Infinix XClub / official OTA',
    note: 'Infinix pushes OTA updates in waves; the XClub app shows your region status.',
  },
  Itel: {
    portal: 'https://www.itel-mobile.com/',
    tool: 'Carlcare support',
    note: 'Itel publishes updates per model and region through Carlcare.',
  },
  Xiaomi: {
    portal: 'https://www.mi.com/global/support/',
    tool: 'Xiaomi official updater (in Settings) / Mi Flash for full reinstall',
    note: 'MIUI/HyperOS updates are region-based; the updater shows the exact version for your region.',
  },
  Redmi: {
    portal: 'https://www.mi.com/global/support/',
    tool: 'Xiaomi official updater (in Settings)',
    note: 'Redmi uses the same MIUI/HyperOS update channel as Xiaomi.',
  },
  Oppo: {
    portal: 'https://www.oppo.com/en/support/',
    tool: 'ColorOS update in Settings',
    note: 'ColorOS updates are released by region and model.',
  },
  Vivo: {
    portal: 'https://www.vivo.com/en/support/',
    tool: 'Funtouch OS updater (in Settings)',
    note: 'Vivo publishes Funtouch OS builds per region.',
  },
  Motorola: {
    portal: 'https://www.motorola.com/support',
    tool: 'Motorola Rescue and Smart Assistant (official)',
    note: 'Motorola publishes release notes per model and channel.',
  },
  'Google Pixel': {
    portal: 'https://developers.google.com/android/ota',
    tool: 'Official full OTA images and Pixel update page',
    note: 'Pixel OTA images are published by Google for every build — this is the most verifiable update path on Android.',
  },
  Nokia: {
    portal: 'https://www.nokia.com/phones/en_int/support',
    tool: 'Nokia official support',
    note: 'Nokia publishes Android builds per model.',
  },
  Huawei: {
    portal: 'https://consumer.huawei.com/en/support/',
    tool: 'HiSuite (official desktop app)',
    note: 'Huawei uses EMUI/HarmonyOS update channels; HiSuite verifies the official build.',
  },
  Apple: {
    portal: 'https://support.apple.com/en-us/118575',
    tool: 'Finder / Apple Devices app (official)',
    note: 'iOS updates are signed by Apple only. Never install an iOS build from a third party.',
  },
  'Apple MacBook': {
    portal: 'https://support.apple.com/en-us/102662',
    tool: 'System Settings > General > Software Update',
    note: 'macOS updates are signed by Apple only.',
  },
  HP: { portal: 'https://support.hp.com/', tool: 'HP Support Assistant', note: 'Install BIOS and driver updates through HP Support Assistant.' },
  Dell: { portal: 'https://www.dell.com/support', tool: 'Dell SupportAssist', note: 'SupportAssist validates the correct driver set for your service tag.' },
  Lenovo: { portal: 'https://support.lenovo.com/', tool: 'Lenovo Vantage', note: 'Vantage installs the signed driver and BIOS updates for your model.' },
  Acer: { portal: 'https://www.acer.com/support', tool: 'Acer Care Center', note: 'Use Care Center for signed driver updates.' },
  Asus: { portal: 'https://www.asus.com/support/', tool: 'MyASUS', note: 'MyASUS installs validated BIOS and driver updates.' },
  Toshiba: { portal: 'https://support.dynabook.com/', tool: 'Dynabook service station', note: 'Legacy Toshiba laptops use Dynabook support.' },
  MSI: { portal: 'https://www.msi.com/support', tool: 'MSI Center', note: 'MSI Center manages signed driver updates.' },
  'Other Windows': {
    portal: 'https://www.microsoft.com/software-download/windows11',
    tool: 'Windows Update / Update Assistant',
    note: 'Use Windows Update first, then the official Update Assistant for feature upgrades.',
  },
  'Other Android': {
    portal: 'https://support.google.com/android/answer/7680439',
    tool: 'System update in Settings',
    note: 'Check Settings > System > System update for your manufacturer build.',
  },
};

function versionParts(value) {
  const matches = String(value || '').match(/\d+(\.\d+)*/g);
  if (!matches) return [];
  return matches[matches.length - 1].split('.').map((n) => Number(n));
}

export function compareVersions(a, b) {
  const left = versionParts(a);
  const right = versionParts(b);
  if (!left.length || !right.length) return 0;
  const len = Math.max(left.length, right.length);
  for (let i = 0; i < len; i += 1) {
    const l = left[i] || 0;
    const r = right[i] || 0;
    if (l !== r) return l < r ? -1 : 1;
  }
  return 0;
}

const CATEGORY_COMMANDS = {
  android: [
    'adb shell getprop ro.build.version.release',
    'adb shell getprop ro.build.version.incremental',
    'adb shell getprop ro.product.model',
    'adb shell settings put global auto_update_apps 1',
    'echo "Now open Settings > System > System update on the phone."',
  ],
  iphone: [
    'open https://support.apple.com/en-us/118575',
    'echo "Update on-device: Settings > General > Software Update. Charge above 50% and use Wi-Fi."',
  ],
  windows: [
    'Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber',
    'Get-WindowsUpdate -Install -AcceptAll -IgnoreReboot 2>$null',
    'UsoClient StartScan',
    'Start-Process ms-settings:windowsupdate',
  ],
  macbook: [
    'softwareupdate --list',
    'softwareupdate --install --all',
    'sw_vers',
  ],
};

export function planUpdate({ brand: inputBrand, model, category = 'android', currentVersion, targetVersion }) {
  const brand =
    inputBrand ||
    (category === 'iphone'
      ? 'Apple'
      : category === 'macbook'
        ? 'Apple MacBook'
        : category === 'windows'
          ? 'Other Windows'
          : 'Other Android');
  const source = UPDATE_SOURCES[brand] || UPDATE_SOURCES['Other Android'];
  const comparison = targetVersion ? compareVersions(currentVersion, targetVersion) : null;
  const status = !targetVersion
    ? 'check-required'
    : comparison === 0
      ? 'up-to-date'
      : comparison < 0
        ? 'update-available'
        : 'ahead';

  const steps = [
    {
      title: 'Back up before updating',
      detail: 'Updates occasionally fail and roll back. Keep a current backup before starting.',
    },
    {
      title: 'Free space and power',
      detail: 'Free at least 8 GB (phone) or 20 GB (laptop) and keep the device on charge for the whole install.',
    },
    {
      title: `Update through the official channel for ${brand}`,
      detail: `${source.tool}. ${source.note}`,
    },
    {
      title: 'Verify the build afterwards',
      detail: 'Re-run the collector command after updating and compare the build number with the official release page.',
    },
  ];

  const warnings = [
    'Only manufacturer-signed builds are safe. ICEBACK never hosts or repackages firmware.',
    'If the installer fails twice, stop and let a technician check storage health before trying again.',
  ];
  if (category === 'iphone') {
    steps.push({
      title: 'Do not install beta or third-party IPSW files',
      detail: 'iOS builds are signed by Apple only. Recovery mode with the official update is the safe fallback.',
    });
  }

  return {
    brand,
    model,
    category,
    currentVersion: currentVersion || null,
    targetVersion: targetVersion || null,
    status,
    source,
    steps,
    commands: CATEGORY_COMMANDS[category] || CATEGORY_COMMANDS.android,
    warnings,
    generatedAt: new Date().toISOString(),
  };
}

export function buildUpdateBundle(plan) {
  const guide = [
    'ICEBACK DEVICE CARE - SOFTWARE UPDATE PLAN',
    '==========================================',
    `Brand: ${plan.brand || 'unknown'}`,
    `Model: ${plan.model || 'unknown'}`,
    `Current version: ${plan.currentVersion || 'not reported'}`,
    `Target version: ${plan.targetVersion || 'not reported'}`,
    `Status: ${plan.status}`,
    '',
    `Official portal: ${plan.source.portal}`,
    `Official tool: ${plan.source.tool}`,
    `${plan.source.note}`,
    '',
    'STEPS',
    ...plan.steps.map((step, index) => `  ${index + 1}. ${step.title}\n     ${step.detail}`),
    '',
    `COMMANDS (${plan.category})`,
    ...plan.commands.map((command) => `  ${command}`),
    '',
    'NOTES',
    ...plan.warnings.map((warning) => `  - ${warning}`),
    '',
    'Generated by ICEBACK DEVICE CARE. Only manufacturer-signed updates are supported.',
  ].join('\n');

  const script = (plan.category === 'windows'
    ? ['# ICEBACK update bundle (PowerShell)']
    : ['#!/usr/bin/env bash', '# ICEBACK update bundle']
  )
    .concat(plan.commands, [''])
    .join('\n');

  const slug = String(plan.brand || 'device').toLowerCase().replace(/\s+/g, '-');
  return {
    name: `iceback-update-${slug}-${Date.now()}.zip`,
    buffer: zipFiles([
      { name: 'UPDATE-GUIDE.txt', data: guide },
      { name: plan.category === 'windows' ? 'run-update.ps1' : 'run-update.sh', data: script },
    ]),
  };
}

const statusLabel = {
  'check-required': 'Check the installed version first',
  'update-available': 'Update available',
  'up-to-date': 'Already on the target version',
  ahead: 'Installed version is newer than the target',
};

export const statusText = statusLabel;
export const plan = { statusText };
