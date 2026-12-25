import { preview } from 'vite';

export default async function globalSetup() {
  const server = await preview({
    preview: {
      port: 4173,
      host: '127.0.0.1',
      strictPort: true,
    },
  });

  return async () => {
    if (
      'closeAllConnections' in server.httpServer &&
      typeof server.httpServer.closeAllConnections === 'function'
    ) {
      server.httpServer.closeAllConnections();
    }
    await new Promise<void>((resolve, reject) => {
      server.httpServer.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  };
}
