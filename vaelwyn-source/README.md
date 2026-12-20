# Vaelwyn Mini source

The original KayKit files live in `../vaelwyn-mini/packs/`. The game loads those files directly through `src/kaykit-packs.js`. Each pack includes its license and a SHA-256 manifest.

Install dependencies with `npm ci`, then run `npm run dev` or `npm run build -- --base ./`. The preparation script stages the shared runtime assets from the adjacent game directory.
