import pkg from '../../package.json';

function parseVersion(raw: string): { semver: string; name: string; code: number } {
  const match = raw.trim().match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) {
    return { semver: '1.1.0', name: '1.1', code: 11 };
  }
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = match[3] ? Number(match[3]) : 0;
  return {
    semver: `${major}.${minor}.${patch}`,
    name: `${major}.${minor}`,
    code: Math.max(1, major * 10 + minor),
  };
}

const parsed = parseVersion(typeof pkg.version === 'string' ? pkg.version : '1.1.0');

export const APP_SEMVER = parsed.semver;
export const APP_VERSION_NAME = parsed.name;
export const APP_VERSION_CODE = parsed.code;
