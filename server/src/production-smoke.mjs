import http from "http";

const BASE_URL = process.env.SMOKE_URL || "http://localhost:5000";
const passed = [];
const failed = [];

async function check(label, fn) {
  try {
    await fn();
    passed.push(label);
  } catch (err) {
    failed.push(`${label}: ${err.message}`);
  }
}

async function get(path) {
  return new Promise((resolve, reject) => {
    http.get(`${BASE_URL}${path}`, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    }).on("error", reject);
  });
}

async function main() {
  await check("Health endpoint", async () => {
    const r = await get("/api/health");
    if (r.status !== 200) throw new Error(`Expected 200 got ${r.status}`);
  });

  await check("CORS test", async () => {
    const r = await get("/api/cors-test");
    if (r.status !== 200) throw new Error(`Expected 200 got ${r.status}`);
  });

  await check("Config endpoint", async () => {
    const r = await get("/api/config");
    if (r.status !== 200) throw new Error(`Expected 200 got ${r.status}`);
    if (!r.body.data?.allowedOrigins) throw new Error("Missing allowedOrigins in config");
  });

  await check("Menu items public API", async () => {
    const r = await get("/api/menu");
    if (r.status !== 200) throw new Error(`Expected 200 got ${r.status}`);
    if (!Array.isArray(r.body.data?.items)) throw new Error("Expected array response for items");
  });

  await check("Categories public API", async () => {
    const r = await get("/api/categories");
    if (r.status !== 200) throw new Error(`Expected 200 got ${r.status}`);
  });

  await check("Site content public API", async () => {
    const r = await get("/api/site/content");
    if (r.status !== 200) throw new Error(`Expected 200 got ${r.status}`);
  });

  await check("Robots.txt", async () => {
    const r = await get("/robots.txt");
    if (r.status !== 200) throw new Error(`Expected 200 got ${r.status}`);
  });

  await check("Sitemap.xml", async () => {
    const r = await get("/sitemap.xml");
    if (r.status !== 200) throw new Error(`Expected 200 got ${r.status}`);
  });

  console.log(`\nResults: ${passed.length} passed, ${failed.length} failed`);
  if (failed.length) {
    console.log("\nFailed checks:");
    failed.forEach((f) => console.log(`  ✗ ${f}`));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Smoke test error:", err.message);
  process.exit(1);
});
