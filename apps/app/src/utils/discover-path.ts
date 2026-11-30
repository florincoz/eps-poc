const discoverPathKey = 'eventcore.discover-path';

export function rememberDiscoverPath(path: string) {
  sessionStorage.setItem(discoverPathKey, path);
}

export function lastDiscoverPath(): string {
  return sessionStorage.getItem(discoverPathKey) ?? '/';
}
