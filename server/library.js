import { all, get, run, id, now } from './db.js';

/**
 * Legitimate-source catalogue for the Firmware, Driver and App centres.
 * ICEBACK never hosts firmware itself: every entry points at the manufacturer's
 * own distribution channel, and the signature column says exactly what the
 * manufacturer publishes. Anything not verifiable stays 'not-provided'.
 */
const FIRMWARE = [
  {
    manufacturer: 'Samsung',
    model: 'Galaxy A15',
    version: 'Latest official OTA for your CSC region',
    region: 'Region and carrier dependent',
    os: 'Android / One UI',
    size_bytes: 4_200_000_000,
    compatibility: 'SM-A155F, SM-A155M, SM-A155F/DS',
    source_name: 'Samsung Smart Switch + Samsung support',
    source_url: 'https://www.samsung.com/support/',
    signature_status: 'verified-by-source',
    status: 'approved',
    notes: 'Smart Switch installs the carrier-approved build for the exact model code. Check Settings > About phone > Model code first.',
  },
  {
    manufacturer: 'Samsung',
    model: 'Galaxy S23',
    osu: 'Android / One UI',
    region: 'Region and carrier dependent',
    os: 'Android / One UI',
    size_bytes: 7_800_000_000,
    compatibility: 'SM-S911B, SM-S911U, SM-S911U1',
    source_name: 'Samsung Smart Switch + Samsung support',
    source_url: 'https://www.samsung.com/support/',
    signature_status: 'verified-by-source',
    status: 'approved',
    notes: 'Use Smart Switch for a full official reinstall. Do not mix builds from another region.',
  },
  {
    manufacturer: 'Xiaomi',
    model: 'Redmi Note 13',
    osu: 'HyperOS / MIUI',
    region: 'Global / India / EEA builds are separate',
    os: 'Android / HyperOS',
    size_bytes: 5_600_000_000,
    compatibility: '23124RA7EO and matching regional variants',
    source_name: 'Xiaomi official updater + Mi Flash',
    source_url: 'https://www.mi.com/global/support/',
    signature_status: 'verified-by-source',
    status: 'approved',
    notes: 'Region matters: a Global build will not install on an India-only device. The updater enforces this.',
  },
  {
    manufacturer: 'Google Pixel',
    model: 'Pixel 7',
    osu: 'Android (Pixel full OTA)',
    region: 'Global',
    os: 'Android',
    size_bytes: 2_100_000_000,
    compatibility: 'Pixel 7 (panther) — build must match the device codename',
    source_name: 'Google Pixel OTA image page',
    source_url: 'https://developers.google.com/android/ota',
    signature_status: 'verified-by-source',
    status: 'approved',
    notes: 'Google publishes full OTA images and SHA-256 checksums for every build. Verify the checksum before flashing.',
  },
  {
    manufacturer: 'Apple',
    model: 'iPhone 13',
    osu: 'iOS',
    region: 'Worldwide (signed by Apple only)',
    os: 'iOS',
    size_bytes: 6_100_000_000,
    compatibility: 'iPhone14,5 (A2633/A2482/A2631/A2634)',
    source_name: 'Apple device support — Finder / Apple Devices',
    source_url: 'https://support.apple.com/en-us/118575',
    signature_status: 'verified-by-source',
    status: 'approved',
    notes: 'iOS restores are signed live by Apple. A third-party IPSW cannot be installed once Apple stops signing that version.',
  },
  {
    manufacturer: 'Tecno',
    model: 'Spark 20',
    osu: 'HiOS',
    region: 'Africa / regional OTA',
    os: 'Android / HiOS',
    compatibility: 'Check Settings > About phone for the exact build',
    source_name: 'Tecno support + Carlcare',
    source_url: 'https://www.tecno-mobile.com/',
    signature_status: 'not-provided',
    status: 'approved',
    notes: 'Tecno releases OTA packages per region through Carlcare. No public hash is published, so ICEBACK marks it not-provided.',
  },
  {
    manufacturer: 'Infinix',
    model: 'Note 40',
    osu: 'XOS',
    region: 'Africa / regional OTA',
    os: 'Android / XOS',
    compatibility: 'Check Settings > About phone for the exact build',
    source_name: 'Infinix official support / XClub',
    source_url: 'https://www.infinixmobility.com/',
    signature_status: 'not-provided',
    status: 'approved',
    notes: 'Use the in-device updater. A regional OTA package will refuse to install on a different region build.',
  },
  {
    manufacturer: 'HP',
    model: 'HP 15s',
    osu: 'Windows 11',
    region: 'Worldwide',
    os: 'Windows 11',
    size_bytes: 380_000_000,
    compatibility: 'BIOS updates are matched to the exact product ID',
    source_name: 'HP Support Center + HP Support Assistant',
    source_url: 'https://support.hp.com/',
    signature_status: 'verified-by-source',
    notes: 'HP publishes signed BIOS and firmware packages per product ID. Never install a BIOS from another model.',
    status: 'approved',
  },
  {
    manufacturer: 'Apple MacBook',
    model: 'MacBook Air M1',
    osu: 'macOS',
    region: 'Worldwide',
    os: 'macOS',
    size_bytes: 12_000_000_000,
    source_name: 'Apple macOS update — System Settings',
    source_url: 'https://support.apple.com/en-us/102662',
    signature_status: 'verified-by-source',
    status: 'approved',
    notes: 'macOS updates are Apple-signed. On Apple silicon a DFU revive needs a second Mac with Apple Configurator.',
  },
];



const SOFTWARE = [
  { name: 'Samsung Smart Switch', vendor: 'Samsung', platform: 'windows', category: 'Device utility', version: 'Latest', file_type: 'EXE installer', source_name: 'Samsung official download', source_url: 'https://www.samsung.com/us/support/owners/app/smart-switch', executable: 1, verified: 1, notes: 'Official backup, restore and firmware update tool for Galaxy devices.' },
  { name: 'Apple Devices', vendor: 'Apple', platform: 'windows', category: 'Device utility', version: 'Latest', file_type: 'MSIX installer', source_name: 'Microsoft Store / Apple Support', source_url: 'https://support.apple.com/en-us/102642', executable: 1, verified: 1, notes: 'Replaces iTunes for device backup, transfer and iOS updates on Windows.' },
  { name: 'Xiaomi Mi Flash Tool', vendor: 'Xiaomi', platform: 'windows', category: 'Recovery tool', version: 'Latest', file_type: 'EXE installer', source_name: 'Xiaomi support', source_url: 'https://www.mi.com/global/support/', executable: 1, verified: 1, notes: 'Authorized service flashing only. Requires an unlocked bootloader on supported models.' },
  { name: 'HP Support Assistant', vendor: 'HP', platform: 'windows', category: 'Manufacturer support software', version: 'Latest', file_type: 'EXE installer', source_name: 'HP Support', source_url: 'https://support.hp.com/us-en/topic/support-assistant', executable: 1, verified: 1, notes: 'Signed BIOS and driver updates for HP laptops.' },
  { name: 'Dell SupportAssist', vendor: 'Dell', platform: 'windows', category: 'Manufacturer support software', version: 'Latest', file_type: 'EXE installer', source_name: 'Dell Support', source_url: 'https://www.dell.com/support/home/en-us/product-support/product/supportassist/overview', executable: 1, verified: 1, notes: 'Driver and BIOS updates validated against your service tag.' },
  { name: 'Android File Transfer', vendor: 'Google', platform: 'macos', category: 'Device utility', version: 'Latest', file_type: 'DMG installer', source_name: 'Google Android', source_url: 'https://www.android.com/filetransfer/', executable: 1, verified: 1, notes: 'Official macOS file transfer tool for Android devices.' },
  { name: 'Android Platform Tools (ADB)', vendor: 'Google', platform: 'windows', category: 'Diagnostic tool', version: 'Latest', file_type: 'ZIP archive', source_name: 'Android developer downloads', source_url: 'https://developer.android.com/tools/releases/platform-tools', executable: 1, verified: 1, notes: 'Official ADB and fastboot. Used by the diagnostic scripts in ICEBACK bundles.' },
  { name: 'Google Play Services update', vendor: 'Google', platform: 'android', category: 'Official application update', version: 'Latest', file_type: 'Play Store delivery', source_name: 'Google Play', source_url: 'https://play.google.com/store/apps/details?id=com.google.android.gms', executable: 0, verified: 1, notes: 'Always update through Play Store; sideloading a mismatched build breaks the device.' },
  { name: 'Apple Configurator', vendor: 'Apple', platform: 'macos', category: 'Device utility', version: 'Latest', file_type: 'Mac App Store', source_name: 'Apple App Store', source_url: 'https://apps.apple.com/us/app/apple-configurator/id1037126344', executable: 0, verified: 1, notes: 'For managed devices only. Requires supervision already in place.' },
  { name: 'Windows Update Assistant', vendor: 'Microsoft', platform: 'windows', category: 'Operating system', version: 'Latest', file_type: 'EXE installer', source_name: 'Microsoft Software Download', source_url: 'https://www.microsoft.com/software-download/windows11', executable: 1, verified: 1, notes: 'Official in-place upgrade and repair path for Windows 11.' },
];

export function ensureLibrary() {
  const seeded = get("SELECT value FROM meta WHERE key = 'library_seeded'");
  if (seeded) return;

  for (const item of FIRMWARE) {
    run(
      `INSERT INTO firmware_packages (id, manufacturer, model, version, region, os, size_bytes, compatibility, source_name, source_url, signature_status, status, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id(),
      item.manufacturer,
      item.model,
      item.version || item.osu || 'Latest official release',
      item.region || null,
      item.os || null,
      item.size_bytes || null,
      item.compatibility || null,
      item.source_name,
      item.source_url,
      item.signature_status,
      item.status,
      item.notes || null,
      now()
    );
  }

  for (const item of DRIVERS_SEED()) {
    run(
      `INSERT INTO driver_packages (id, vendor, category, name, version, os_support, source_name, source_url, verified, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      id(),
      item.vendor,
      item.category,
      item.name,
      item.version || 'Latest',
      item.os_support || null,
      item.source_name,
      item.source_url,
      item.verified ? 1 : 0,
      item.notes || null,
      now()
    );
  }

  for (const item of SOFTWARE) {
    run(
      `INSERT INTO software_packages (id, name, vendor, platform, category, version, file_type, source_name, source_url, executable, verified, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id(),
      item.name,
      item.vendor,
      item.platform,
      item.category,
      item.version || 'Latest',
      item.file_type || null,
      item.source_name,
      item.source_url,
      item.executable ? 1 : 0,
      item.verified ? 1 : 0,
      item.notes || null,
      now()
    );
  }

  run("INSERT INTO meta (key, value) VALUES ('library_seeded', ?)", now());
}

function DRIVERS_SEED() {
  return [
    { vendor: 'Intel', category: 'Network', name: 'Intel Ethernet / Wi-Fi adapter driver', os_support: 'Windows 10, Windows 11', source_name: 'Intel Download Center', source_url: 'https://www.intel.com/content/www/us/en/download-center/home.html', verified: 1, notes: 'Match the adapter model shown in Device Manager.' },
    { vendor: 'Realtek', category: 'Audio', name: 'Realtek High Definition Audio driver', os_support: 'Windows 10, Windows 11', source_name: 'OEM support site (HP / Dell / Lenovo)', source_url: 'https://support.hp.com/', verified: 1, notes: 'Realtek ships through laptop makers; the OEM package is the signed one for your board.' },
    { vendor: 'Qualcomm', category: 'USB', name: 'Qualcomm USB / QDLoader driver', os_support: 'Windows 10, Windows 11', source_name: 'Qualcomm product support', source_url: 'https://www.qualcomm.com/support', verified: 1, notes: 'Required for authorized service tools only. Not needed for ordinary file transfer.' },
    { vendor: 'Apple', category: 'USB', name: 'Apple Devices / Finder device support', os_support: 'Windows 10, Windows 11, macOS 13+', source_name: 'Apple Support', source_url: 'https://support.apple.com/en-us/102642', verified: 1, notes: 'The Apple Devices app is the supported way to transfer files and update an iPhone from Windows.' },
    { vendor: 'Samsung', category: 'USB', name: 'Samsung Android USB driver', os_support: 'Windows 10, Windows 11', source_name: 'Samsung developer support', source_url: 'https://developer.samsung.com/android/tools-sdks/Samsung-Android-USB-Driver-for-Windows', verified: 1, notes: 'Official driver for ADB and file transfer.' },
    { vendor: 'Broadcom', category: 'Bluetooth', name: 'Broadcom Bluetooth adapter driver', os_support: 'Windows 10, Windows 11', source_name: 'OEM support site', source_url: 'https://support.hp.com/', verified: 1, notes: 'Install the OEM package for your exact laptop model.' },
    { vendor: 'NVIDIA', category: 'Graphics', name: 'NVIDIA graphics driver', os_support: 'Windows 10, Windows 11', source_name: 'NVIDIA driver downloads', source_url: 'https://www.nvidia.com/Download/index.aspx', verified: 1, notes: 'Use the Game Ready or Studio driver matching the GPU model.' },
    { vendor: 'AMD', category: 'Graphics', name: 'AMD Radeon / chipset driver', os_support: 'Windows 10, Windows 11', source_name: 'AMD support', source_url: 'https://www.amd.com/en/support', verified: 1, notes: 'Chipset driver first, then graphics.' },
    { vendor: 'Microsoft', category: 'Network', name: 'Windows Wi-Fi and network stack repair', os_support: 'Windows 10, Windows 11', source_name: 'Microsoft Support', source_url: 'https://support.microsoft.com/windows/fix-wi-fi-connection-issues-in-windows', verified: 1, notes: 'Built-in repair path before reinstalling drivers.' },
  ];
}

/** Refuse an incompatible firmware choice instead of offering it. */
export function compatibilityVerdict(pkg, device) {
  if (!device) return { ok: true, reason: 'No registered device selected — compatibility is checked against the listed model code.' };
  if (device.brand && device.brand.toLowerCase() !== String(pkg.manufacturer).toLowerCase()) {
    return { ok: false, reason: `This package is for ${pkg.manufacturer}; your device is ${device.brand}.` };
  }
  if (device.model && pkg.model && !pkg.model.toLowerCase().includes(String(device.model).toLowerCase())) {
    return { ok: false, reason: `This package is for ${pkg.model}; your device is ${device.model}.` };
  }
  return { ok: true, reason: 'Manufacturer and model match the registered device.' };
}

export function listFirmware() {
  return all('SELECT * FROM firmware_packages ORDER BY manufacturer, model');
}

export function listDrivers() {
  return all('SELECT * FROM driver_packages ORDER BY category, vendor');
}

export function listSoftware() {
  return all('SELECT * FROM software_packages ORDER BY platform, name');
}
