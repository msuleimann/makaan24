import { isWeakPassword } from './password-policy';

describe('isWeakPassword', () => {
  it.each(['password1234', 'Password2026!', '1234567890', 'qwertz123456', 'aaaaaaaaaaaa', 'Makaan24-2026', 'iloveyou2026', '123dragon4567'])('rejects %s', (pw) => {
    expect(isWeakPassword(pw)).toBe(true);
  });
  it('rejects passwords built from the own name or email', () => {
    expect(isWeakPassword('Suleiman2026!', { name: 'Ata Suleiman' })).toBe(true);
    expect(isWeakPassword('mustermann99', { email: 'mustermann@example.org' })).toBe(true);
  });
  it.each(['Sicher-Haus-42-Blau', 'tram7-garten-kiwi', 'Wohnung am Park 3x'])('accepts %s', (pw) => {
    expect(isWeakPassword(pw, { email: 'test@example.org', name: 'Test Person' })).toBe(false);
  });
});
