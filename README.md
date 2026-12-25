# Taiwo Jegede

I’m an AWS-certified AI engineer working remotely from Texas. I build tools for education and healthcare. I’m currently working on Mentoraas, which checks international transcripts against graduate program prerequisites.

[Explore the interactive desk](https://taiwo-jegede.vercel.app/) · [Written portfolio](https://taiwo-jegede.vercel.app/about.html) · [Résumé](media/Taiwo-Jegede_Resume.pdf) · [Email](mailto:jegedetaiwo95@gmail.com)

## Selected work

- [Goalwright](https://www.goalwright.com/) helps teachers draft and review special education plans. [Test results on page 1 of my résumé](media/Taiwo-Jegede_Resume.pdf#page=1&zoom=100,0,750).
- [AgroAdvisor AR](https://agroadvisor-eta.vercel.app/) helps Arkansas farmers check answers in English and Spanish against Extension publications. [Read the research](https://www.mdpi.com/2297-8747/31/5/174).

[More projects](https://taiwo-jegede.vercel.app/about.html#archive) · [Experience](https://taiwo-jegede.vercel.app/about.html#experience) · [Credentials](https://taiwo-jegede.vercel.app/about.html#credentials)

## Local development

Run `python -m http.server 8080 --bind 127.0.0.1` in this directory and open [localhost](http://127.0.0.1:8080). The pages use browser modules and need HTTP. There is no frontend build.

Edit [about.html](about.html) for project facts, sample steps, roles and credentials. [profile.js](profile.js) reads that HTML for the 3D scene. Keep the downloadable PDF in sync with job changes. The activity chart uses a dated snapshot in [activity.json](activity.json).

The homepage shows a still of the desk until the 3D scene has loaded. After changing how the desk looks or its home view, run `node scripts/desk-stills.cjs` with the local server running to retake it (needs Playwright and Chromium).

The assistant bundles the same page when the Cloudflare Worker is built. Update the Worker alongside content changes. Its only secret is `GEMINI_API_KEY`. The local frontend points at the hosted assistant by default. The tests intercept requests and never submit real questions.

## Checks

With Node 24, run `node --test tests/portfolio.test.mjs`. To run the browser checks with Playwright and Chromium installed, run `node tests/chat-links.cjs`. Check the Worker bundle without publishing with `wrangler deploy --dry-run --config worker/wrangler.toml`.
