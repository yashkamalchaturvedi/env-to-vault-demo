# env-to-vault-demo

A tiny demo app whose API key starts life in a `.env` file.

Run it:

```bash
npx netlify-cli dev
```

The serverless function in `netlify/functions/secret.js` reads
`ACME_API_KEY` from the environment and returns a masked form of it.
