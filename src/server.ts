import { createApp } from "./app.js";
import { createPool } from "./db.js";

async function start() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const pool = createPool(process.env.DATABASE_URL);
  const app = createApp(pool);
  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, () => console.log(`Indigenous database ecosystem listening on port ${port}`));
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
