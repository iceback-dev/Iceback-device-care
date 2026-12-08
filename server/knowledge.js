/**
 * ICEBACK AutoFix knowledge base.
 * Every entry is a real diagnostic tree: causes with base likelihood, follow-up
 * questions that re-weight them, and platform-specific repair commands that are
 * packaged into a downloadable fix bundle.
 */

export const CATEGORIES = [
  { id: 'android', label: 'Android phone', short: 'Android' },
  { id: 'iphone', label: 'iPhone', short: 'iPhone' },
  { id: 'windows', label: 'Windows laptop', short: 'Windows' },
  { id: 'macbook', label: 'MacBook', short: 'MacBook' },
];

export const BRANDS = {
  android: [
    'Samsung',
    'Tecno',
    'Infinix',
    'Xiaomi',
    'Redmi',
    'Oppo',
    'Vivo',
    'Motorola',
    'Google Pixel',
    'Nokia',
    'Huawei',
    'Itel',
    'Other Android',
  ],
  iphone: ['Apple'],
  windows: ['HP', 'Dell', 'Lenovo', 'Acer', 'Asus', 'Toshiba', 'MSI', 'Other Windows'],
  macbook: ['Apple MacBook'],
};

export const MODELS = {
  Samsung: ['Galaxy A05', 'Galaxy A15', 'Galaxy A25', 'Galaxy A35', 'Galaxy A55', 'Galaxy S21', 'Galaxy S22', 'Galaxy S23', 'Galaxy S24', 'Galaxy Note 20'],
  Tecno: ['Spark 10', 'Spark 20', 'Camon 20', 'Camon 30', 'Pova 5', 'Pova 6', 'Phantom X2'],
  Infinix: ['Hot 30', 'Hot 40', 'Note 30', 'Note 40', 'Zero 30', 'Smart 8'],
  Xiaomi: ['Redmi Note 12', 'Redmi Note 13', 'Xiaomi 13', 'Xiaomi 14', 'Poco X5', 'Poco X6'],
  Redmi: ['Redmi 10', 'Redmi 12', 'Redmi 13C', 'Redmi Note 11', 'Redmi Note 12', 'Redmi Note 13'],
  Oppo: ['A17', 'A38', 'A58', 'A78', 'Reno 8', 'Reno 11'],
  Vivo: ['Y17s', 'Y27', 'Y36', 'V27', 'V29'],
  Motorola: ['Moto G14', 'Moto G24', 'Moto G54', 'Edge 40'],
  'Google Pixel': ['Pixel 6a', 'Pixel 7', 'Pixel 7a', 'Pixel 8', 'Pixel 8 Pro'],
  Nokia: ['G21', 'G22', 'C32'],
  Huawei: ['Nova 11i', 'Y9a', 'P30 Lite'],
  Itel: ['A60', 'P40', 'S23'],
  'Other Android': ['Other model'],
  Apple: ['iPhone 11', 'iPhone 12', 'iPhone 13', 'iPhone 14', 'iPhone 15', 'iPhone SE', 'iPhone XR', 'iPhone 11 Pro', 'iPhone 14 Pro'],
  'Apple MacBook': ['MacBook Air M1', 'MacBook Air M2', 'MacBook Pro 13"', 'MacBook Pro 14"', 'MacBook Pro 16"', 'MacBook Air 2019', 'MacBook Pro 2017'],
  HP: ['HP 250 G8', 'HP 15s', 'HP Pavilion 14', 'HP EliteBook 840', 'HP ProBook 450'],
  Dell: ['Dell Inspiron 15', 'Dell Latitude 3420', 'Dell Vostro 3500', 'Dell XPS 13'],
  Lenovo: ['Lenovo IdeaPad 3', 'Lenovo IdeaPad Slim 3', 'ThinkPad T14', 'Lenovo V15'],
  Acer: ['Acer Aspire 3', 'Acer Aspire 5', 'Acer Aspire 7'],
  Asus: ['Asus VivoBook 15', 'Asus Vivobook Go 14', 'Asus TUF Gaming F15'],
  Toshiba: ['Satellite C50', 'Satellite Pro', 'Satellite L50'],
  MSI: ['Modern 14', 'GF63 Thin'],
  'Other Windows': ['Other model'],
  'Other Android': ['Other model'],
};

const Q = (id, question, options) => ({ id, question, options });

export const PROBLEMS = [
  {
    id: 'audio_no_sound',
    title: 'No sound / audio not working',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['no sound', 'audio', 'speaker', 'mute', 'silent', 'sound not working', 'no audio', 'headphone'],
    risk: 'low',
    causes: [
      { key: 'software_mute', title: 'Software mute or wrong output route', weight: 34, detail: 'A mute flag, Do Not Disturb mode or a stale Bluetooth route is routing sound to a device that is not playing.' },
      { key: 'audio_service', title: 'Audio service / daemon failure', weight: 22, detail: 'The operating system audio service has crashed or failed to start, so media plays silently.' },
      { key: 'app_permission', title: 'App-level volume or permission', detail: 'A single app is muted, or its audio permission was removed by a recent update.' },
      { key: 'hardware', title: 'Speaker or audio jack hardware fault', detail: 'Lint, water damage or a failed speaker module can silence output even when software is healthy.' },
    ],
    questions: [
      {
        id: 'headphones',
        question: 'Does sound work when headphones or a Bluetooth speaker are connected?',
        options: [
          { value: 'yes', label: 'Yes, other outputs work', weights: { software_mute: 2, hardware: -2 } },
          { value: 'no', label: 'No, nothing plays anywhere', weights: { software_mute: 1, hardware: 2 } },
          { value: 'unsure', label: 'Not sure', weights: {} },
        ],
      },
      {
        id: 'recent',
        question: 'Did this start after an update, drop or water contact?',
        options: [
          { value: 'update', label: 'After an update', weights: { software_mute: 2 } },
          { value: 'drop', label: 'After a drop or water', weights: { hardware: 3 } },
          { value: 'nothing', label: 'Nothing happened', weights: { software_mute: 1 } },
        ],
      },
    ],
    steps: [
      { title: 'Clear every mute path', detail: 'Media, call, alarm and notification volumes are separate. Set media volume to maximum and confirm no Bluetooth device is silently attached.' },
      { title: 'Restart the audio service', detail: 'Run the fix bundle: it restarts the audio stack and re-applies output routes without wiping data.' },
      { title: 'Test one known-good media file', detail: 'Play a locally stored track (not a stream) to separate a network/app problem from a device fault.' },
      { title: 'Check for debris in the speaker grille', detail: 'Use a soft brush only. Never insert metal or compressed air directly into the speaker mesh.' },
    ],
    scripts: {
      android: [
        'adb shell settings put system sound_effects_enabled 1',
        'adb shell media volume --stream 3 --set 15',
        'adb shell dumpsys audio | grep -i -E "mute|stream volume"',
        'adb shell cmd media_session volume --stream 3 --set 15',
        'adb reboot',
      ],
      iphone: [
        '# iPhone: no remote shell. Follow the on-device steps in the report, then:',
        '# Settings > Sounds & Haptics > move the ringer slider, then reboot the phone.',
        'open https://support.apple.com/en-us/102637',
      ],
      windows: [
        'Get-Service Audiosrv, AudioEndpointBuilder | Restart-Service -Force',
        'Get-PnpDevice -Class AudioEndpoint | Where-Object Status -ne "OK" | Enable-PnpDevice -Confirm:$false',
        'sfc /scannow',
        'Write-Host "Reboot Windows after these commands complete."',
      ],
      macos: [
        'sudo killall coreaudiod',
        'sudo launchctl kickstart -k system/com.apple.audio.coreaudiod',
        'system_profiler SPAudioDataType | head -40',
        'echo "If output is still silent, check System Settings > Sound > Output."',
      ],
    },
    escalate: 'Escalate to a technician when headphones work but the speaker stays silent after a full reset — that is a speaker module replacement.',
  },

  {
    id: 'audio_mic',
    title: 'Microphone not working on calls',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['mic', 'microphone', 'caller cannot hear', 'voice note', 'muted mic'],
    risk: 'low',
    causes: [
      { key: 'permission', title: 'App microphone permission revoked', detail: 'Android and iOS revoke microphone access after long idle periods or OS updates.' },
      { key: 'blocked', title: 'Mic hole blocked by case, dust or screen protector', detail: 'A misaligned case or dust in the bottom mic port reduces input to near silence.' },
      { key: 'route', title: 'Audio routed to the wrong input', detail: 'A connected Bluetooth device or headset can capture the microphone instead of the phone.' },
      { key: 'hardware', title: 'Microphone hardware fault', detail: 'Water damage or a failed flex cable silences the mic completely.' },
    ],
    questions: [
      {
        id: 'apps',
        question: 'Does the microphone fail in every app, or only one?',
        options: [
          { value: 'every', label: 'Every app', weights: { route: 1, hardware: 2 } },
          { value: 'one', label: 'Only one app', weights: { permission: 3 } },
          { value: 'recorder', label: 'Only in the voice recorder', weights: { permission: 2 } },
        ],
      },
    ],
    steps: [
      { title: 'Check permissions per app', detail: 'Open Settings and confirm microphone access for the app you are using. Toggle it off and back on to force a fresh grant.' },
      { title: 'Disconnect every Bluetooth and wired headset', detail: 'Re-test a voice note with nothing connected.' },
      { title: 'Clean the microphone port', detail: 'A soft brush, gently. Test with a voice recording app before and after.' },
    ],
    scripts: {
      android: [
        'adb shell dumpsys package com.whatsapp | grep -i microphone',
        'adb shell pm grant com.whatsapp android.permission.RECORD_AUDIO',
        'adb shell dumpsys audio | grep -i "input"',
        'adb reboot',
      ],
      iphone: ['open https://support.apple.com/en-us/102640'],
      windows: [
        'Get-PnpDevice -Class AudioEndpoint | Format-Table FriendlyName, Status',
        'Start-Process ms-settings:privacy-microphone',
      ],
      macos: [
        'system_profiler SPAudioDataType | head -40',
        'open "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone"',
      ],
    },
    escalate: 'Escalate when voice recordings stay silent after a factory reset — that is a microphone module fault.',
  },

  {
    id: 'battery_drain',
    title: 'Battery drains too fast',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['battery', 'drain', 'battery dies', 'battery health', 'power', 'charging fast drain'],
    risk: 'low',
    causes: [
      { key: 'background', title: 'Background apps keeping the device awake', detail: 'Runaway background sync or a stuck app prevents the device from entering deep sleep.' },
      { key: 'radio', title: 'Weak signal forcing maximum radio power', detail: 'A weak mobile signal or constant Wi-Fi scanning dramatically increases power draw.' },
      { key: 'aging', title: 'Aged battery with reduced capacity', detail: 'Lithium cells lose 15-25% capacity after 500 full cycles.' },
      { key: 'heat', title: 'Heat from a case or heavy gaming', detail: 'Sustained heat accelerates drain and permanently degrades capacity.' },
    ],
    questions: [
      {
        id: 'age',
        question: 'How old is the device battery?',
        options: [
          { value: 'new', label: 'Under 1 year', weights: { background: 2, aging: -2 } },
          { value: 'mid', label: '1 to 2 years', weights: { aging: 1 } },
          { value: 'old', label: 'Over 2 years', weights: { aging: 3 } },
        ],
      },
      {
        id: 'pattern',
        question: 'Does it drain while idle in standby?',
        options: [
          { value: 'idle', label: 'Yes, even when unused', weights: { background: 3, radio: 1 } },
          { value: 'heavy', label: 'Only with heavy use', weights: { heat: 2, aging: 1 } },
          { value: 'unsure', label: 'Not sure', weights: {} },
        ],
      },
    ],
    steps: [
      { title: 'Read the real battery report', detail: 'Android: Settings > Battery > Battery usage. iPhone: Settings > Battery > Battery Health. Windows: powercfg /batteryreport. MacBook: System Information > Power.' },
      { title: 'Restrict the top background consumer', detail: 'Limit background activity for the top three apps in the battery report, then observe one full charge cycle.' },
      { title: 'Stabilise the radio', detail: 'Switch to Wi-Fi calling in weak-signal areas and disable constant Bluetooth/Wi-Fi scanning.' },
      { title: 'Calibrate once', detail: 'Charge to 100%, use until the device shuts down, then charge uninterrupted to 100%. Do this once, not routinely.' },
    ],
    scripts: {
      android: [
        'adb shell dumpsys batterystats --reset',
        'adb shell dumpsys deviceidle force-idle',
        'adb shell dumpsys battery',
        'adb shell cmd batterystats clear',
      ],
      iphone: [
        'open https://support.apple.com/en-us/101575',
        'echo "Settings > Battery > Battery Health: replace the battery below 80% maximum capacity."',
      ],
      windows: [
        'powercfg /batteryreport /output "$env:USERPROFILE\\Desktop\\battery-report.html"',
        'powercfg /energy /output "$env:USERPROFILE\\Desktop\\energy-report.html"',
        'Write-Host "Open the reports on your Desktop to see design vs actual capacity."',
      ],
      macos: [
        'system_profiler SPPowerDataType | grep -A 12 "Battery Information"',
        'pmset -g',
        'echo "Cycle count above 1000 or service status not Normal means a battery service."',
      ],
    },
    escalate: 'Escalate when battery health is below 80%, the case is swelling, or the device shuts down randomly at 20-30%.',
  },

  {
    id: 'charging_issue',
    title: 'Phone or laptop will not charge',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['charging', 'not charging', 'charger', 'usb', 'port', 'power adapter'],
    risk: 'medium',
    causes: [
      { key: 'cable', title: 'Cable, adapter or wall socket fault', detail: 'The most common cause by far. A worn cable or underpowered adapter delivers too little current.' },
      { key: 'port', title: 'Dirty or damaged charging port', detail: 'Compacted lint blocks contact; a bent connector pin prevents negotiation entirely.' },
      { key: 'software', title: 'Charging limited by software or battery protection', detail: 'Optimised charging, thermal throttling or a stuck power-management service pauses charging.' },
      { key: 'battery', title: 'Battery or charging IC fault', detail: 'A failed charge controller or a battery that no longer accepts current needs board-level repair.' },
    ],
    questions: [
      {
        id: 'cable_test',
        question: 'Have you tried a different cable and adapter?',
        options: [
          { value: 'yes', label: 'Yes, same result', weights: { port: 2, battery: 1, cable: -2 } },
          { value: 'no', label: 'Not yet', weights: { cable: 3 } },
          { value: 'sometimes', label: 'It charges if I wiggle the cable', weights: { port: 4 } },
        ],
      },
      {
        id: 'heat',
        question: 'Does the device get warm near the port while plugged in?',
        options: [
          { value: 'yes', label: 'Yes, it gets hot', weights: { battery: 2, port: 1 } },
          { value: 'no', label: 'No change in temperature', weights: { cable: 1, port: 1 } },
          { value: 'unsure', label: 'Not sure', weights: {} },
        ],
      },
    ],
    steps: [
      { title: 'Swap the cable and adapter', detail: 'Use a known-good charger of the correct rating. This rules out the most common fault first.' },
      { title: 'Clean the port safely', detail: 'Power off, use a wooden toothpick or soft brush to lift lint. Never use metal pins or liquid.' },
      { title: 'Check the charging limit', detail: 'iPhone: Settings > Battery > Charging Optimisation. Android: Settings > Battery > Adaptive charging. Disable temporarily to test.' },
      { title: 'Test in a different power source', detail: 'Try a different wall socket and, for laptops, a different USB-C port.' },
    ],
    scripts: {
      android: [
        'adb shell dumpsys battery | grep -E "status|health|level|voltage|temperature"',
        'adb shell dumpsys deviceidle disable',
        'adb reboot',
      ],
      iphone: [
        'open https://support.apple.com/en-us/108392',
        'echo "If a different cable and adapter still fail, book a port inspection."',
      ],
      windows: [
        'powercfg /batteryreport /output "$env:USERPROFILE\\Desktop\\battery-report.html"',
        'Get-CimInstance Win32_Battery | Format-List Name, EstimatedChargeRemaining, BatteryStatus',
        'Get-PnpDevice -Class Battery | Format-Table FriendlyName, Status',
      ],
      macos: [
        'system_profiler SPPowerDataType | grep -A 20 "AC Charger"',
        'ioreg -rn AppleSmartBattery | grep -E "ExternalConnected|IsCharging|Amperage"',
      ],
    },
    escalate: 'Stop charging and escalate immediately if the battery swells, the port is loose, or there is a burning smell.',
  },

  {
    id: 'slow_device',
    title: 'Device is very slow or laggy',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['slow', 'lag', 'freezing', 'hangs', 'unresponsive', 'slow phone', 'slow laptop'],
    risk: 'low',
    causes: [
      { key: 'storage', title: 'Storage nearly full', detail: 'Below roughly 10% free space, flash storage and swap slow down sharply.' },
      { key: 'startup', title: 'Too many startup and background processes', detail: 'Auto-start apps and startup entries compete for CPU and RAM.' },
      { key: 'thermal', title: 'Thermal throttling from dust or heat', detail: 'Dust-blocked vents force the CPU to run far below its rated speed.' },
      { key: 'storage_health', title: 'Failing storage or degraded drive', detail: 'A worn SSD or failing flash shows up first as stalls and long freezes.' },
    ],
    questions: [
      {
        id: 'free',
        question: 'How much free storage does the device have?',
        options: [
          { value: 'low', label: 'Less than 10%', weights: { storage: 4 } },
          { value: 'ok', label: 'More than 20%', weights: { storage: -2, startup: 2 } },
          { value: 'unsure', label: 'Not sure', weights: {} },
        ],
      },
      {
        id: 'when',
        question: 'When is it slowest?',
        options: [
          { value: 'start', label: 'Right after switching on', weights: { startup: 3 } },
          { value: 'heavy', label: 'Under heavy load or gaming', weights: { thermal: 3 } },
          { value: 'always', label: 'All the time, even idle', weights: { storage_health: 2, storage: 1 } },
        ],
      },
    ],
    steps: [
      { title: 'Free at least 15% storage', detail: 'Move media off the device and clear app caches. Keep at least 10-15% permanently free.' },
      { title: 'Disable startup apps', detail: 'Windows: Task Manager → Startup apps. Android: Settings → Apps → disable auto-start. macOS: System Settings → General → Login Items.' },
      { title: 'Clear the cache, not the data', detail: 'Clearing app cache is safe and reversible. Clearing app data deletes logins.' },
      { title: 'Check drive and memory health', detail: 'Windows: chkdsk and CrystalDiskInfo. macOS: Disk Utility First Aid. Android: Settings → Battery → usage.' },
    ],
    scripts: {
      android: [
        'adb shell dumpsys meminfo | head -25',
        'adb shell df -h /data',
        'adb shell cmd package trim-caches 12GB',
        'adb reboot',
      ],
      iphone: [
        'open https://support.apple.com/en-us/101572',
        'echo "Settings > General > iPhone Storage: offload unused apps, keep 10% free."',
      ],
      windows: [
        'Get-PSDrive C | Select-Object Used,Free',
        'Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name,CPU,WS',
        'Get-PhysicalDisk | Select-Object FriendlyName,HealthStatus,MediaType',
        'cleanmgr /sagerun:1',
      ],
      macos: [
        'df -h /',
        'ps -Ao pcpu,comm -r | head -10',
        'diskutil info / | grep -E "SMART|Free Space"',
        'sudo periodic daily weekly monthly',
      ],
    },
    escalate: 'Escalate when a SMART or drive-health check reports a failing disk, or freezes persist after freeing 20% storage.',
  },

  {
    id: 'storage_full',
    title: 'Storage full / cannot install apps',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['storage', 'no space', 'storage full', 'insufficient storage', 'disk full'],
    causes: [
      { key: 'media', title: 'Photos, videos and downloaded media', detail: 'Media is usually the largest single consumer on phones.' },
      { key: 'apps', title: 'App data and cached downloads', detail: 'Messaging apps cache every received image and voice note.' },
      { key: 'system', title: 'System files and old updates', detail: 'Windows WinSxS and macOS snapshots can hold tens of gigabytes.' },
      { key: 'junk', title: 'Temporary files and duplicate backups', detail: 'Old device backups and installer leftovers accumulate silently.' },
    ],
    questions: [
      {
        id: 'kind',
        question: 'What is using the most space?',
        options: [
          { value: 'photos', label: 'Photos and videos', weights: { media: 4 } },
          { value: 'apps', label: 'Apps and chats', weights: { apps: 4 } },
          { value: 'unknown', label: 'System / unknown', weights: { system: 3, junk: 1 } },
        ],
      },
    ],
    steps: [
      { title: 'Back up first', detail: 'Copy photos and documents off the device before deleting anything.' },
      { title: 'Move media to cloud or a computer', detail: 'Use Google Photos, iCloud or a direct cable copy, then delete the local originals.' },
      { title: 'Clear messaging app caches', detail: 'WhatsApp: Storage and Data > Manage Storage. Telegram: Data and Storage > Storage Usage.' },
      { title: 'Run the built-in cleanup', detail: 'Windows: Settings > System > Storage > Temporary files. macOS: System Settings > General > Storage.' },
    ],
    scripts: {
      android: [
        'adb shell df -h /data',
        'adb shell du -sh /sdcard/DCIM /sdcard/Download /sdcard/WhatsApp 2>/dev/null',
        'adb shell pm trim-caches 4096M',
      ],
      iphone: [
        'open https://support.apple.com/en-us/101572',
        'echo "Settings > General > iPhone Storage to review the largest apps."',
      ],
      windows: [
        'Get-ChildItem C:\\ -Directory | ForEach-Object { $s=(Get-ChildItem $_.FullName -Recurse -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum; [pscustomobject]@{Folder=$_.Name; GB=[math]::Round($s/1GB,2)} } | Sort-Object GB -Descending | Select-Object -First 8',
        'Dism.exe /Online /Cleanup-Image /StartComponentCleanup',
        'cleanmgr /sagerun:1',
      ],
      macos: [
        'du -sh ~/Library/Caches ~/Downloads 2>/dev/null',
        'tmutil listlocalsnapshots /',
        'echo "System Settings > General > Storage to review recommendations."',
      ],
    },
    escalate: 'Escalate if storage frees up but the device still stalls — that points to failing flash storage.',
  },

  {
    id: 'app_crash',
    title: 'Apps keep crashing or closing',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['crash', 'closing', 'app stops', 'force close', 'not responding', 'app error'],
    risk: 'low',
    causes: [
      { key: 'cache', title: 'Corrupted app cache or data', detail: 'A bad cache write after an update is the single most common cause.' },
      { key: 'update', title: 'App incompatible with the current OS version', detail: 'An app built for an older API level can crash on a new OS release.' },
      { key: 'storage', title: 'No free storage for the app to write to', detail: 'Apps crash when they cannot write temporary files.' },
      { key: 'memory', title: 'Memory pressure', detail: 'Too many background apps leave no RAM for the foreground app.' },
    ],
    questions: [
      {
        id: 'scope',
        question: 'Is it one app or many?',
        options: [
          { value: 'one', label: 'Only one app', weights: { cache: 3, update: 1 } },
          { value: 'many', label: 'Many apps', weights: { memory: 3, storage: 1 } },
          { value: 'after_update', label: 'Since the last system update', weights: { update: 4 } },
        ],
      },
    ],
    steps: [
      { title: 'Force stop and clear cache for the failing app', detail: 'This removes corrupted temporary files without losing your login.' },
      { title: 'Check for an app update', detail: 'Update through Play Store or App Store; many crashes are fixed in the next release.' },
      { title: 'Free storage above 10%', detail: 'Apps need working space to write temporary files.' },
      { title: 'Reinstall the app', detail: 'Uninstall, reboot, then reinstall from the official store. Your account data stays in the cloud.' },
    ],
    scripts: {
      android: [
        'adb shell pm clear-cache com.whatsapp',
        'adb shell dumpsys dropbox --print | grep -i "FATAL EXCEPTION" | tail -20',
        'adb shell dumpsys meminfo | head -20',
      ],
      iphone: [
        'open https://support.apple.com/en-us/102625',
        'echo "Offload the app: Settings > General > iPhone Storage > app > Offload App."',
      ],
      windows: [
        'Get-WinEvent -FilterHashtable @{LogName="Application"; Level=2} -MaxEvents 10 | Select-Object TimeCreated,ProviderName,Message',
        'Get-Process | Sort-Object WS -Descending | Select-Object -First 8 Name,WS',
      ],
      macos: [
        'log show --predicate "process == \\"ReportCrash\\"" --last 1h | tail -30',
        'defaults read com.apple.loginwindow TALLogoutSavesState 2>/dev/null',
      ],
    },
    escalate: 'Escalate when apps crash in safe mode with full storage free — that suggests a system or storage fault.',
  },

  {
    id: 'network_issue',
    title: 'No internet, Wi-Fi or mobile data problems',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['wifi', 'wi-fi', 'internet', 'data', 'network', 'no connection', 'dns', 'sim'],
    risk: 'low',
    causes: [
      { key: 'dns', title: 'DNS or IP configuration failure', detail: 'Connected but no internet is almost always DNS or a bad IP lease.' },
      { key: 'credentials', title: 'Saved network credentials or captive portal', detail: 'A stale saved network or unaccepted captive portal blocks traffic.' },
      { key: 'radio', title: 'Radio state stuck (airplane mode, modem hang)', detail: 'A hung modem needs a radio-level reset.' },
      { key: 'router', title: 'Router or carrier outage', detail: 'The fault may be upstream: router, ISP or the local cell tower.' },
    ],
    questions: [
      {
        id: 'type',
        question: 'Which connection fails?',
        options: [
          { value: 'wifi', label: 'Wi-Fi', weights: { dns: 2 } },
          { value: 'data', label: 'Mobile data', weights: { dns: 1 } },
          { value: 'both', label: 'Both Wi-Fi and mobile data', weights: { dns: 2 } },
          { value: 'one_site', label: 'One site or app only', weights: { dns: 3 } },
        ],
      },
      {
        id: 'others',
        question: 'Do other devices work on the same network?',
        options: [
          { value: 'yes', label: 'Yes, other devices work', weights: { dns: 3 } },
          { value: 'no', label: 'No, the whole network is down', weights: { dns: -1 } },
          { value: 'unsure', label: 'Not sure', weights: {} },
        ],
      },
    ],
    steps: [
      { title: 'Test a second device on the same network', detail: 'This separates a device fault from a router or ISP fault.' },
      { title: 'Forget and rejoin the network', detail: 'Removes a stale IP lease or corrupted security key.' },
      { title: 'Reset network settings', detail: 'Restores DNS, APN and Wi-Fi config. You will re-enter Wi-Fi passwords.' },
      { title: 'Try a public DNS server', detail: 'Set 1.1.1.1 / 1.0.0.1 to rule out a failing ISP DNS resolver.' },
    ],
    scripts: {
      android: [
        'adb shell settings put global private_dns_mode off',
        'adb shell dumpsys connectivity | grep -E "NetworkAgentInfo|Dns" | head -20',
        'adb shell cmd wifi list-scan-results 2>/dev/null | head',
      ],
      iphone: [
        'open https://support.apple.com/en-us/102480',
        'echo "Settings > General > Transfer or Reset > Reset > Reset Network Settings."',
      ],
      windows: [
        'ipconfig /flushdns',
        'ipconfig /release; ipconfig /renew',
        'netsh winsock reset',
        'Test-NetConnection 1.1.1.1 -Port 53',
      ],
      macos: [
        'sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder',
        'networksetup -setdnsservers Wi-Fi 1.1.1.1 8.8.8.8',
        'ping -c 4 1.1.1.1',
      ],
    },
    escalate: 'Escalate when mobile data fails on every SIM and Wi-Fi is fine — that is usually a modem or antenna fault.',
  },

  {
    id: 'update_failed',
    title: 'Software update fails or will not install',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['update', 'upgrade', 'software update', 'install fails', 'update error', 'not updating', 'version'],
    risk: 'medium',
    causes: [
      { key: 'space', title: 'Not enough free space to stage the update', detail: 'Android and Windows need 5-10 GB free before they will install an update.' },
      { key: 'network', title: 'Interrupted or metered download', detail: 'A dropped connection leaves a partial package that fails verification.' },
      { key: 'server', title: 'Update server or staged rollout', detail: 'Manufacturers release in waves; a device can be healthy and simply not selected yet.' },
      { key: 'corrupt', title: 'Corrupted update cache or recovery state', detail: 'A failed previous attempt leaves the cache unusable until it is cleared.' },
    ],
    questions: [
      {
        id: 'free',
        question: 'Is at least 8 GB free on the device?',
        options: [
          { value: 'yes', label: 'Yes', weights: { space: -2, corrupt: 2 } },
          { value: 'no', label: 'No / not sure', weights: { space: 4 } },
        ],
      },
      {
        id: 'error',
        question: 'What happens when you try to update?',
        options: [
          { value: 'none', label: 'It says no update available', weights: { server: 3 } },
          { value: 'download', label: 'Download stops or fails', weights: { space: 2, corrupt: 2 } },
          { value: 'install', label: 'It fails while installing', weights: { corrupt: 4 } },
        ],
      },
    ],
    steps: [
      { title: 'Free at least 8 GB', detail: 'Update packages are unpacked before installation and need double space.' },
      { title: 'Update over stable Wi-Fi and with 60% battery', detail: 'Updates abort on metered connections and low battery.' },
      { title: 'Clear the update cache', detail: 'Android: Settings > Apps > Google Play Services → Storage → Clear cache. Windows: Delete the SoftwareDistribution folder.' },
      { title: 'Use the manufacturer updater if OTA keeps failing', detail: 'Samsung Smart Switch, Xiaomi Mi Flash official tool, or the Windows Update Assistant.' },
    ],
    scripts: {
      android: [
        'adb shell cmd package compile -m speed -f -a',
        'adb shell pm trim-caches 8192M',
        'adb shell settings put global ota_disable_automatic_update 0',
        'adb reboot',
      ],
      iphone: [
        'open https://support.apple.com/en-us/118575',
        'echo "Update over Wi-Fi with 50%+ battery, or use a computer with Finder/Apple Devices."',
      ],
      windows: [
        'Get-Service wuauserv, bits, cryptsvc | Restart-Service -Force',
        'Dism.exe /Online /Cleanup-Image /RestoreHealth',
        'sfc /scannow',
        'UsoClient StartScan',
      ],
      macos: [
        'softwareupdate --list',
        'sudo softwareupdate --install --all',
        'softwareupdate --fetch-full-installer --full-installer-version 15.0',
      ],
    },
    escalate: 'Escalate if the installer fails after clearing the update cache — that usually needs a firmware reinstall.',
  },

  {
    id: 'bootloop',
    title: 'Device stuck on logo, restarting or will not boot',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['bootloop', 'stuck on logo', 'wont turn on', 'restart loop', 'boot', 'black screen after logo', 'startup'],
    risk: 'high',
    causes: [
      { key: 'corrupt_os', title: 'Corrupted system partition after a failed update', detail: 'An interrupted update leaves the system image incomplete.' },
      { key: 'storage', title: 'Failing internal storage', detail: 'Flash wear prevents the bootloader from reading the system image.' },
      { key: 'power', title: 'Battery or power delivery fault', detail: 'A battery that cannot supply peak current causes restarts under load.' },
      { key: 'app', title: 'A recently installed app or module blocking boot', detail: 'System-level apps and Magisk modules can break the boot sequence.' },
    ],
    questions: [
      {
        id: 'when',
        question: 'When did it start?',
        options: [
          { value: 'update', label: 'After an update', weights: { corrupt_os: 4 } },
          { value: 'app', label: 'After installing something', weights: { app: 3 } },
          { value: 'sudden', label: 'Suddenly, with no change', weights: { storage: 3, power: 2 } },
        ],
      },
      {
        id: 'charge',
        question: 'Does it stay on longer while plugged into power?',
        options: [
          { value: 'yes', label: 'Yes, it behaves better on charger', weights: { power: 4 } },
          { value: 'no', label: 'No difference', weights: { power: -2, corrupt_os: 1 } },
        ],
      },
    ],
    steps: [
      { title: 'Charge uninterrupted for 60 minutes', detail: 'Boot loops drain the battery below the level needed to complete boot.' },
      { title: 'Enter recovery mode and wipe cache only', detail: 'Android: hold Power + Volume Up. Choose Wipe cache partition. Do not factory reset yet.' },
      { title: 'Boot in safe mode', detail: 'Android: hold Power, long-press Power off, tap Safe mode. If it boots, a third-party app is the cause.' },
      { title: 'Reinstall the official firmware only if recovery fails', detail: 'Use the manufacturer official tool and the exact model firmware. This erases data.' },
    ],
    scripts: {
      android: [
        'adb devices',
        'adb reboot recovery',
        'adb shell getprop ro.boot.slot_suffix',
        'adb shell getprop ro.product.model',
        'echo "In recovery: Wipe cache partition, then Reboot system now."',
      ],
      iphone: [
        'open https://support.apple.com/en-us/108900',
        'echo "Recovery mode: connect to a computer, then Update (not Restore) first."',
      ],
      windows: [
        'Start-Process "ms-settings:recovery"',
        'reconfig /scannow',
        'Dism.exe /Online /Cleanup-Image /RestoreHealth',
        'bcdedit /enum',
      ],
      macos: [
        'echo "Boot to Recovery: hold Power on Apple Silicon, or Command+R on Intel."',
        'diskutil list',
        'diskutil verifyVolume /',
      ],
    },
    escalate: 'Escalate before wiping data. A technician can often recover data from a boot-looping device with authorised tools.',
  },

  {
    id: 'black_screen',
    title: 'Screen is black but the device is on',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['black screen', 'screen dark', 'display', 'no picture', 'backlight'],
    risk: 'high',
    causes: [
      { key: 'display_off', title: 'Display output routed away or asleep', detail: 'A connected external screen or a stuck proximity sensor keeps the panel off.' },
      { key: 'software', title: 'System UI crash', detail: 'A crashed display service leaves a black panel while the device runs.' },
      { key: 'backlight', title: 'Backlight or display cable fault', detail: 'A dropped device can detach the display connector while the phone still vibrates.' },
      { key: 'battery', title: 'Battery too low to power the panel', detail: 'The panel needs more current than the charging circuit can supply at 0%.' },
    ],
    questions: [
      {
        id: 'signs',
        question: 'Does the device vibrate, ring or show notification sounds?',
        options: [
          { value: 'yes', label: 'Yes, it responds', weights: { software: 3, display_off: 2 } },
          { value: 'no', label: 'Completely dead', weights: { backlight: 2 } },
          { value: 'unsure', label: 'Not sure', weights: {} },
        ],
      },
      {
        id: 'light',
        question: 'In a dark room, is there any faint glow from the screen?',
        options: [
          { value: 'yes', label: 'Yes, faint glow', weights: { software: 3 } },
          { value: 'no', label: 'No glow at all', weights: { backlight: 4 } },
        ],
      },
    ],
    steps: [
      { title: 'Force a restart', detail: 'Android: hold Power 15 seconds. iPhone 8+: press Volume Up, Volume Down, then hold Side until the logo.' },
      { title: 'Disconnect every accessory', detail: 'Remove cases, cables and external displays, then try again.' },
      { title: 'Shine a torch on the panel', detail: 'A faint image with no backlight confirms a backlight fault, not a dead board.' },
      { title: 'Check for a display signal', detail: 'Plug into a monitor or use screen mirroring. If the image appears, the panel or cable is at fault.' },
    ],
    scripts: {
      android: [
        'adb devices',
        'adb shell dumpsys display | grep -E "mScreenState|Display Power"',
        'adb shell input keyevent 26',
        'adb shell input keyevent 26',
      ],
      iphone: [
        'open https://support.apple.com/en-us/102375',
        'echo "Force restart first; if there is no image, book a display inspection."',
      ],
      windows: [
        'Get-CimInstance -Namespace root\\wmi -ClassName WmiMonitorBasicDisplayParams | Format-List',
        'Get-PnpDevice -Class Monitor | Format-Table FriendlyName,Status',
        'Write-Host "Press Win+Ctrl+Shift+B to reset the graphics driver."',
      ],
      macos: [
        'system_profiler SPDisplaysDataType | head -30',
        'pmset displaysleepnow',
        'echo "Reset SMC on Intel Macs if the panel stays black."',
      ],
    },
    escalate: 'Escalate when the torch test shows an image but no backlight, or the device shows no sign of life at all.',
  },

  {
    id: 'overheating',
    title: 'Device overheats',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['hot', 'overheat', 'temperature', 'burning', 'thermal'],
    risk: 'high',
    causes: [
      { key: 'process', title: 'Runaway process pinning the CPU', detail: 'A background app or malware can keep the CPU at 100% indefinitely.' },
      { key: 'charging', title: 'Heat while charging', detail: 'Fast charging plus heavy use or a thick case traps heat.' },
      { key: 'dust', title: 'Blocked cooling vents or fan', detail: 'Dust mats in laptop vents cut airflow and force thermal throttling.' },
      { key: 'battery', title: 'Degrading or swelling battery', detail: 'An aging cell generates excess heat and can swell.' },
    ],
    questions: [
      {
        id: 'when',
        question: 'When does it get hot?',
        options: [
          { value: 'charging', label: 'While charging', weights: { battery: 3 } },
          { value: 'load', label: 'Under load', weights: { fan: 3 } },
          { value: 'idle', label: 'Even when idle', weights: { battery: 2, vents: 2 } },
        ],
      },
    ],
    steps: [
      { title: 'Stop charging and close demanding apps', detail: 'Remove the case and let the device cool in open air — never in a fridge.' },
      { title: 'Clean the vents and fan', detail: 'Compressed air in short bursts, held upright. Dust is the most common laptop cause.' },
      { title: 'Check what is using the CPU', detail: 'A single process at high CPU for hours is a bug, not normal load.' },
      { title: 'Inspect the battery for swelling', detail: 'A lifted screen or bulging back cover means stop using the device.' },
    ],
    scripts: {
      android: [
        'adb shell dumpsys battery | grep temperature',
        'adb shell dumpsys thermalservice | head -30',
        'adb shell top -n 1 -o %CPU -s 20 | head -15',
      ],
      iphone: [
        'open https://support.apple.com/en-us/118431',
        'echo "Remove the case while charging and avoid direct sun in the phone."',
      ],
      windows: [
        'Get-CimInstance Win32_TemperatureProbe | Format-List Name,CurrentReading',
        'Get-Process | Sort-Object CPU -Descending | Select-Object -First 8 Name,CPU',
        'powercfg /energy',
      ],
      macos: [
        'pmset -g thermlog',
        'powermetrics --samplers smc -n 1 | grep -i temp',
        'echo "Check Activity Monitor for a runaway process."',
      ],
    },
    escalate: 'Escalate immediately if the case is swollen, the device is hot when off, or there is a burning smell.',
  },

  {
    id: 'touch_issue',
    title: 'Touchscreen not responding correctly',
    categories: ['android', 'iphone'],
    keywords: ['touch', 'unresponsive screen', 'touch not working', 'touch not responding', 'ghost touch', 'ghost touch'],
    risk: 'medium',
    causes: [
      { key: 'protector', title: 'Screen protector or moisture on the glass', detail: 'Thick protectors and damp fingers confuse capacitive touch.' },
      { key: 'software', title: 'Touch firmware or software glitch', detail: 'A stuck touch service or a bad update breaks input handling.' },
      { key: 'digitizer', title: 'Digitizer fault', detail: 'A damaged touch layer fails in bands or specific areas.' },
      { key: 'charging', title: 'Uncertified charger causing touch noise', detail: 'A poor charger injects electrical noise that the touch layer reads as input.' },
    ],
    questions: [
      {
        id: 'area',
        question: 'Is the whole screen unresponsive or only some areas?',
        options: [
          { value: 'all', label: 'Whole screen', weights: { software: 3 } },
          { value: 'band', label: 'Bands or one area', weights: { digitizer: 4 } },
          { value: 'ghost', label: 'It registers touches by itself', weights: { charging: 3, protector: 2 } },
        ],
      },
    ],
    steps: [
      { title: 'Remove the screen protector and case', detail: 'Test touch on the bare glass before anything else.' },
      { title: 'Test while unplugged', detail: 'If touch improves off the charger, replace the charger.' },
      { title: 'Restart, then test in safe mode', detail: 'Android safe mode disables third-party apps that may intercept touch.' },
      { title: 'Check for a touch firmware update', detail: 'Some manufacturers ship touch panel fixes through system updates.' },
    ],
    scripts: {
      android: [
        'adb shell getevent -lt /dev/input/event* | head -20',
        'adb shell dumpsys input | grep -i "touch" | head -20',
        'adb reboot',
      ],
      iphone: [
        'open https://support.apple.com/en-us/102644',
        'echo "If touch fails after a restart with no protector, book a display service."',
      ],
      windows: [
        'Get-PnpDevice -Class HIDClass | Format-Table FriendlyName, Status',
        'Get-Service TabletInputService | Restart-Service -Force',
      ],
      macos: [
        'defaults read com.apple.AppleMultitouchTrackpad 2>/dev/null | head -20',
        'echo "MacBook trackpad faults are hardware — book a service."',
      ],
    },
    escalate: 'Escalate when touch fails in bands with no protector fitted — that is a display/digitizer replacement.',
  },

  {
    id: 'frp_locked',
    title: 'Factory Reset Protection (FRP) screen after reset',
    categories: ['android'],
    keywords: ['frp', 'factory reset protection', 'verify your account', 'google account after reset', 'reset locked'],
    risk: 'high',
    causes: [
      { key: 'ownership', title: 'Device reset without removing the previous Google account', detail: 'Android requires the last signed-in Google account to verify ownership after a reset.' },
      { key: 'secondhand', title: 'Device bought second-hand still linked to the seller', detail: 'Only the original owner can complete verification.' },
    ],
    questions: [
      {
        id: 'owner',
        question: 'Are you the original owner with access to the Google account on this device?',
        options: [
          { value: 'yes', label: 'Yes, I own the account', weights: { ownership: 3 } },
          { value: 'no', label: 'No, I bought it used', weights: { secondhand: 4 } },
        ],
      },
    ],
    steps: [
      { title: 'Sign in with the exact account used before the reset', detail: 'Google verification needs the previous account, not a new one.' },
      { title: 'Use the official Google account recovery flow', detail: 'accounts.google.com/signin/recovery lets you prove ownership by phone or backup email.' },
      { title: 'If bought second-hand, contact the seller', detail: 'The seller must remove the device from their Google account remotely.' },
      { title: 'Ask the manufacturer for documented support', detail: 'With proof of purchase, Samsung, Xiaomi and others can guide official verification.' },
    ],
    scripts: {
      android: [
        'echo "FRP cannot be bypassed and ICEBACK will never attempt it."',
        'open https://accounts.google.com/signin/recovery',
        'open https://support.google.com/android/answer/6172890',
      ],
    },
    escalate: 'A verified technician can witness and document the official Google verification with you. Ownership protections are never bypassed.',
  },

  {
    id: 'screen_lock',
    title: 'Forgotten PIN, password or pattern',
    categories: ['android', 'iphone'],
    risk: 'high',
    keywords: ['forgot pin', 'forgot pattern', 'screen lock', 'forgot password', 'locked out', 'pattern lock'],
    steps: [
      'Confirm the phone is yours and signed in to your own account.',
      'On Android 4.4+, use Find My Device to set a new screen lock without erasing (where the device is online).',
      'On iPhone, use iCloud or a trusted computer to restore — this erases the device unless you have a backup.',
      'Understand the cost: a factory reset removes local data that was never backed up.',
      'Never pay anyone who promises to extract the existing PIN or pattern — that is not technically possible.',
    ],
    causes: [
      { key: 'official', title: 'Official account-based unlock available', detail: 'Google Find My Device and Apple iCloud both offer legitimate unlock paths.' },
      { key: 'reset', title: 'Factory reset may be the only remaining option', detail: 'Without a backup or trusted account, data is lost on reset.' },
    ],
    questions: [
      {
        id: 'backup',
        question: 'Do you have a recent cloud backup of this device?',
        options: [
          { value: 'yes', label: 'Yes', weights: { reset: -2, ownership: 2 } },
          { value: 'no', label: 'No', weights: { reset: 3 } },
        ],
      },
    ],
    escalate: 'A technician can only help with official, documented recovery. ICEBACK never bypasses screen locks or ownership protection.',
    scripts: {
      android: ['open https://www.google.com/android/find', 'echo "Use Erase device only if you accept losing local data."'],
      iphone: ['open https://www.icloud.com/find', 'echo "Erase iPhone requires your Apple ID password."'],
    },
  },

  {
    id: 'google_account',
    title: 'Cannot sign in to Google / account recovery',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['google account', 'gmail', 'password', '2fa', 'verification', 'locked out', 'cannot sign in'],
    risk: 'medium',
    causes: [
      { key: 'verification', title: 'Sign-in blocked pending verification', detail: 'Google asks for an extra check after a new device or location.' },
      { key: 'recovery', title: 'Recovery options are outdated', detail: 'An old phone number or backup email prevents recovery.' },
      { key: 'security', title: 'Account flagged by a security review', detail: 'Unusual activity triggers a temporary hold.' },
    ],
    questions: [
      {
        id: 'access',
        question: 'Can you still receive a code on the recovery phone or email?',
        options: [
          { value: 'yes', label: 'Yes', weights: { verification: 3 } },
          { value: 'no', label: 'No', weights: { recovery: 4 } },
        ],
      },
    ],
    steps: [
      { title: 'Use the official Google recovery flow', detail: 'accounts.google.com/signin/recovery — answer from a device and network you used before.' },
      { title: 'Try a device that is already signed in', detail: 'An already-trusted device can approve the sign-in prompt.' },
      { title: 'Update recovery options once you are back in', detail: 'Add a current phone number and backup email immediately.' },
      { title: 'Never share your password with a technician', detail: 'No legitimate repair requires your Google password. ICEBACK staff will never ask for it.' },
    ],
    scripts: {
      android: ['open https://accounts.google.com/signin/recovery', 'echo "ICEBACK never collects or displays Google passwords."'],
      iphone: ['open https://accounts.google.com/signin/recovery'],
      windows: ['Start-Process "https://accounts.google.com/signin/recovery"'],
      macos: ['open https://accounts.google.com/signin/recovery'],
    },
    escalate: 'Escalate only to official Google support. Nobody can retrieve an existing Google password — recovery means resetting it.',
  },

  {
    id: 'storage_health',
    title: 'Storage or drive health problems',
    categories: ['windows', 'macbook', 'android', 'iphone'],
    keywords: ['hard drive', 'ssd', 'disk error', 'bad sectors', 'storage health', 'smart'],
    risk: 'high',
    causes: [
      { key: 'wear', title: 'Drive wear or failing sectors', detail: 'SMART attributes and reallocated sectors reveal a dying drive.' },
      { key: 'full', title: 'Drive too full for normal operation', detail: 'SSDs slow down and can corrupt writes when nearly full.' },
      { key: 'filesystem', title: 'Filesystem corruption', detail: 'An unclean shutdown can leave metadata inconsistent.' },
    ],
    questions: [
      {
        id: 'symptom',
        question: 'What are you seeing?',
        options: [
          { value: 'errors', label: 'Errors or read/write failures', weights: { wear: 4 } },
          { value: 'slow', label: 'Only slow performance', weights: { full: 3, filesystem: 1 } },
        ],
      },
    ],
    steps: [
      { title: 'Back up immediately', detail: 'Any drive with health warnings should be backed up before further testing.' },
      { title: 'Read the SMART report', detail: 'Windows: CrystalDiskInfo or Get-PhysicalDisk. macOS: Disk Utility > First Aid, and smartctl.' },
      { title: 'Run a filesystem check', detail: 'Windows: chkdsk /f. macOS: Disk Utility First Aid.' },
      { title: 'Replace the drive if reallocated sectors are rising', detail: 'Drive replacement is the only real fix for failing flash or platters.' },
    ],
    scripts: {
      windows: [
        'Get-PhysicalDisk | Select-Object FriendlyName,MediaType,HealthStatus,OperationalStatus',
        'Get-Disk | Select-Object Number,FriendlyName,HealthStatus',
        'chkdsk C: /scan',
      ],
      macos: ['diskutil list', 'diskutil verifyVolume /', 'smartctl -a disk0 2>/dev/null || echo "Install smartmontools for SMART detail"'],
      android: ['adb shell df -h /data', 'adb shell dumpsys diskstats | head -20'],
      iphone: ['echo "Settings > General > iPhone Storage to check free space."'],
    },
    escalate: 'Escalate for a drive replacement as soon as SMART shows reallocated or pending sectors.',
  },

  {
    id: 'malware',
    title: 'Pop-ups, unknown apps or suspected malware',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['virus', 'malware', 'popup', 'ads', 'hacked', 'suspicious app', 'spyware'],
    risk: 'high',
    causes: [
      { key: 'sideload', title: 'App installed from outside the official store', detail: 'Sideloaded APKs and cracked installers are the main malware source.' },
      { key: 'profile', title: 'Malicious browser extension or device profile', detail: 'Extensions and profiles inject ads and redirect searches.' },
      { key: 'phishing', title: 'Phishing page or fake update prompt', detail: 'Full-screen “your phone is infected” pages are scams, not infections.' },
    ],
    questions: [
      {
        id: 'source',
        question: 'Did you install anything from outside the official store?',
        options: [
          { value: 'yes', label: 'Yes, recently', weights: { sideload: 5 } },
          { value: 'no', label: 'No', weights: { phishing: 3, profile: 1 } },
        ],
      },
    ],
    steps: [
      { title: 'Do not enter any password on the pop-up', detail: 'Fake infection pages steal credentials. Close the tab or app.' },
      { title: 'Uninstall unknown apps and profiles', detail: 'Android: Settings > Apps > Uninstall. iOS: Settings > General > VPN & Device Management.' },
      { title: 'Remove unknown browser extensions', detail: 'Chrome: chrome://extensions. Safari: Settings > Extensions.' },
      { title: 'Run a reputable scanner', detail: 'Windows: built-in Defender full scan. Android: Play Protect.' },
    ],
    scripts: {
      android: ['adb shell pm list packages -3', 'adb shell settings get global package_verifier_enable', 'adb shell pm list packages -d'],
      windows: [
        'Start-MpScan -ScanType FullScan',
        'Get-MpThreatDetection | Select-Object -First 10 ThreatID,Resources',
        'Get-StartApps | Where-Object { $_.Name -match "search|toolbar" }',
      ],
      macos: ['ls -la ~/Library/LaunchAgents /Library/LaunchAgents 2>/dev/null', 'systemextensionsctl list', 'open "x-apple.systempreferences:com.apple.ExtensionsPreferences"'],
      iphone: ['echo "iOS malware requires a device profile or jailbreak. Check Settings > General > VPN & Device Management."'],
    },
    escalate: 'Escalate when a banking app shows unauthorised activity — change passwords from a clean device first.',
  },

  {
    id: 'camera_issue',
    title: 'Camera will not open or shows a black preview',
    categories: ['android', 'iphone', 'windows', 'macbook'],
    keywords: ['camera', 'black preview', 'camera failed', 'lens', 'webcam'],
    risk: 'low',
    causes: [
      { key: 'permission', title: 'Camera permission or privacy block', detail: 'Windows privacy settings and app permissions can disable the camera entirely.' },
      { key: 'app_hold', title: 'Another app is holding the camera', detail: 'Only one app can own the camera; a background app can block it.' },
      { key: 'cache', title: 'Camera app cache corruption', detail: 'Clearing cache often restores the preview.' },
      { key: 'hardware', title: 'Camera module or flex fault', detail: 'A drop or water exposure can break the module connection.' },
    ],
    questions: [
      {
        id: 'apps',
        question: 'Does the camera fail in every app?',
        options: [
          { value: 'all', label: 'Every app', weights: { permission: 2, hardware: 2 } },
          { value: 'one', label: 'Only one app', weights: { cache: 3, app_hold: 1 } },
        ],
      },
    ],
    steps: [
      { title: 'Close every app using the camera', detail: 'Then reopen the camera app alone.' },
      { title: 'Check camera permission', detail: 'Android/iOS app settings; Windows Settings > Privacy > Camera.' },
      { title: 'Clear the camera app cache', detail: 'Settings > Apps > Camera > Storage > Clear cache.' },
      { title: 'Test the front and rear camera separately', detail: 'One working camera points to a module fault on the other.' },
    ],
    scripts: {
      android: ['adb shell pm clear-cache com.android.camera2', 'adb shell dumpsys media.camera | head -30', 'adb reboot'],
      iphone: ['open https://support.apple.com/en-us/102437'],
      windows: ['Get-PnpDevice -Class Camera | Format-Table FriendlyName,Status', 'Start-Process ms-settings:privacy-webcam'],
      macos: ['system_profiler SPCameraDataType | head -20', 'open "x-apple.systempreferences:com.apple.preference.security?Privacy_Camera"'],
    },
    escalate: 'Escalate when one camera stays black in safe mode — that is a module replacement.',
  },
];

export const PROBLEM_MAP = Object.fromEntries(PROBLEMS.map((p) => [p.id, p]));

export function problemsFor(category) {
  return PROBLEMS.filter((p) => !category || p.categories.includes(category));
}
