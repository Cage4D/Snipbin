export function startPostgres(options: {
  dataDir: string;
  port?: number;
  persistent?: boolean;
}): Promise<{ url: string; stop: () => Promise<void> }>;
export function freePort(): Promise<number>;
