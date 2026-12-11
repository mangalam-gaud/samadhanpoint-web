export function maskEmail(email?: string): string {
  if (!email || typeof email !== 'string') return 'N/A';
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) {
    if (trimmed.length <= 4) return '****';
    return `${trimmed.slice(0, 2)}***${trimmed.slice(-2)}`;
  }
  const user = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);

  let maskedUser = user;
  if (user.length <= 2) {
    maskedUser = `${user[0] || '*'}*`;
  } else if (user.length <= 4) {
    maskedUser = `${user.slice(0, 1)}***${user.slice(-1)}`;
  } else {
    maskedUser = `${user.slice(0, 2)}***${user.slice(-1)}`;
  }

  return `${maskedUser}@${domain}`;
}

export function maskPhone(phone?: string): string {
  if (!phone || typeof phone !== 'string') return 'N/A';
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return '****';

  // Check if starts with country code like +91
  if (trimmed.startsWith('+')) {
    const parts = trimmed.split(' ');
    if (parts.length > 1) {
      const country = parts[0];
      const rest = parts.slice(1).join('');
      if (rest.length <= 4) return `${country} ****`;
      return `${country} ${rest.slice(0, 2)}*****${rest.slice(-2)}`;
    }
  }

  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length >= 10) {
    return `${trimmed.slice(0, 3)}*****${trimmed.slice(-2)}`;
  }

  return `${trimmed.slice(0, 2)}***${trimmed.slice(-2)}`;
}
