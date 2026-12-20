import "reflect-metadata";
import { createApp } from "./app.factory.js";

async function start() {
  const app = await createApp();
  await app.listen(process.env.PORT ?? 4000);
}

// Not awaited: Vercel only opens the port once this file has loaded, so waiting here would hang.
void start();
