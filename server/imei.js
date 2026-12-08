function luhnValid(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let value = Number(digits[i]);
    if (i % 2 === 1) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
  }
  return sum % 10 === 0;
}

/**
 * Real IMEI verification: structure, Luhn check digit, TAC / serial split.
 * Brand and model require a licensed TAC database, so they stay unverified
 * unless an authorised provider is configured.
 */
export function checkImei(raw) {
  const imei = String(raw || '').replace(/\D/g, '');
  const result = {
    input: String(raw || ''),
    imei,
    length: imei.length,
    formatValid: imei.length === 15,
    checkDigitValid: false,
    tac: imei.length >= 8 ? imei.slice(0, 8) : null,
    serial: imei.length === 15 ? imei.slice(8, 14) : null,
    checkDigit: imei.length === 15 ? imei.slice(14) : null,
    identity: {
      status: 'unverified',
      brand: null,
      model: null,
      note: 'Device identity comes from the TAC database, which is licensed to authorised providers.',
    },
    warranty: {
      status: 'unverified',
      note: 'Warranty status requires an authorised manufacturer or carrier provider.',
    },
    blacklist: {
      status: 'unverified',
      note: 'Blacklist status requires an authorised GSMA/CEIR provider.',
    },
    provider: { configured: false, name: null },
    notes: [],
    checkedAt: new Date().toISOString(),
  };

  if (result.formatValid) {
    result.checkDigitValid = luhnValid(imei);
    if (!result.checkDigitValid) {
      result.notes.push('The check digit does not match. This number is mistyped or is not a real IMEI.');
    }
  } else {
    result.notes.push(
      `An IMEI has exactly 15 digits. This number has ${imei.length}. Check the printed label or dial *#06#.`
    );
  }

  result.notes.push('An IMEI identifies hardware. It never contains, reveals or unlocks an account password.');
  return result;
}

/**
 * Optional authorised-provider lookup. Set IMEI_API_URL and IMEI_API_KEY to
 * enable it; without them the report stays honest about what is unverified.
 */
export async function lookupImei(raw) {
  const base = checkImei(raw);
  const url = process.env.IMEI_API_URL;
  const key = process.env.IMEI_API_KEY;
  if (!url || !key || !base.formatValid || !base.checkDigitValid) return base;

  base.provider = { configured: true, name: new URL(url).host };
  try {
    const response = await fetch(`${url}?imei=${encodeURIComponent(base.imei)}`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      base.provider.error = `Provider responded with HTTP ${response.status}`;
      return base;
    }
    const data = await response.json();
    base.identity = {
      status: 'verified',
      brand: data.brand || data.manufacturer || null,
      model: data.model || null,
      note: 'Reported by the authorised provider.',
    };
    if (data.blacklist) {
      base.blacklist = { status: data.blacklist, note: 'Reported by the authorised provider.' };
    }
    if (data.warranty) {
      base.warranty = { status: data.warranty, note: 'Reported by the authorised provider.' };
    }
  } catch (error) {
    base.provider.error = error.message;
  }
  return base;
}
