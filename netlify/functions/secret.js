// BEFORE: the API key comes from a .env file loaded into the process
// environment. Every machine that runs this holds a plaintext copy.
export default async () => {
  const apiKey = process.env.ACME_API_KEY;

  if (!apiKey) {
    return Response.json({ error: "ACME_API_KEY is not set" }, { status: 500 });
  }

  return Response.json({
    source: ".env file",
    masked: apiKey.slice(0, 8) + "•".repeat(8) + apiKey.slice(-4),
    fetchedAt: new Date().toISOString(),
  });
};
