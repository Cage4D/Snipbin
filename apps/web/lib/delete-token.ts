/** Delete tokens stay in this tab only: whoever just made the link can delete it, nobody else. */
const key = (pasteId: string) => `snipbin:delete:${pasteId}`;

export function rememberDeleteToken(pasteId: string, token: string): void {
  try {
    sessionStorage.setItem(key(pasteId), token);
  } catch {
    // Storage can be switched off. The link still works, it just can't be deleted from here.
  }
}

export function readDeleteToken(pasteId: string): string | null {
  try {
    return sessionStorage.getItem(key(pasteId));
  } catch {
    return null;
  }
}
