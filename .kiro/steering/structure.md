---
inclusion: always
---

# Project Structure

## Directory Layout

```
ifanzalukhu97.github.io/
├── _config.yml              # Jekyll configuration (title, description, collections)
├── _layouts/
│   ├── default.html         # Main layout — contains ALL CSS + JS inline
│   └── talk.html            # Talk detail page (wraps default)
├── _talks/                  # Jekyll collection: 1 file per talk → /talks/<slug>/
├── _includes/talk-card.html # Kartu talk (homepage + /talks/)
├── talks.html               # /talks/ — semua talk, grouped per tahun, terbaru di atas
├── slides/                  # Standalone decks: <slug>.html atau <slug>/index.html
│   ├── shared/              # Fonts + vendor JS (three r149, qrcode) yang dipakai >1 deck
│   └── index.html           # Redirect /slides/ → /talks/
├── images/talks/            # Thumbnail slide pertama: <slug>.webp (960×540)
├── images/                  # Static images (speaker photos, QR codes)
│   └── .gitkeep
├── index.html               # / (English) — front matter SEO + include home.html
├── id/index.html            # /id/ (Bahasa Indonesia) — front matter SEO + include home.html
├── _includes/home.html      # Isi homepage untuk kedua bahasa
├── _data/faq.yml            # FAQ EN + ID → section FAQ, JSON-LD FAQPage, llms.txt
├── CNAME                    # Custom domain: www.ifanzalukhu97.com
├── Gemfile                  # Ruby dependencies (jekyll, webrick)
├── Gemfile.lock             # Locked dependency versions
├── _site/                   # Jekyll build output (gitignored content)
├── .jekyll-cache/           # Jekyll build cache
└── .kiro/                   # Kiro configuration
    ├── agents/              # Custom agents (update-badges-certs)
    ├── settings/            # MCP and other settings
    ├── skills/              # Custom skills
    ├── specs/               # Feature specs
    └── steering/            # This file and other steering docs
```

## File Responsibilities

### Core Pages

| File | Role |
|------|------|
| `_includes/home.html` | Semua content homepage, dua bahasa berdampingan: `{% if id %}Indonesia{% else %}English{% endif %}` |
| `_layouts/default.html` | Layout wrapper: `<head>` (CSS, meta, structured data), `<main>{{ content }}</main>`, `<footer>`, `<script>` |

### Talks Collection

- **Talk dan slides = satu kesatuan.** Satu talk = satu file `_talks/<slug>.md` (front matter only). Slides opsional — talk tanpa deck tetap tampil (kartu teks).
- Front matter:
  ```yaml
  title: "Topik"
  date: 2026-11-20
  event: "Nama event"
  venue: "Tempat"          # optional
  summary: "Ringkasan"     # dipakai juga untuk meta description + JSON-LD
  start_time: "18:00"      # optional, WIB; isi berpasangan dengan end_time
  end_time: "21:00"
  city: "Medan"            # event offline: city + region wajib (address, postal_code optional)
  region: "Sumatera Utara"
  online_url: "https://…"  # event online: pakai ini, bukan city
  organizer: { name: "Nama", url: "https://…" }   # wajib kalau city/online_url diisi
  price: 0                 # optional, IDR; hanya kalau harga tiket memang diketahui
  registration_opened: 2026-11-01   # wajib kalau price diisi pada event publik (offers.validFrom)
  audience: "Khusus …"     # optional, untuk event tertutup (jangan isi city/online_url)
  slides_url: /slides/<slug>.html   # optional, boleh .pdf; kalau ada, wajib ada images/talks/<slug>.webp
  links:                   # Event & coverage (event page, IG, LinkedIn, Meetup, …)
    - { label: "Event page", site: "Meetup", url: "https://…" }
  photos: []               # optional, max 10: { src, caption }
  ```
- Output `/talks/<slug>/` (layout `talk`) — termasuk JSON-LD schema.org `Event` (hanya kalau `city`/`online_url` diisi; sesi internal, tertutup, atau yang belum terkonfirmasi jangan diisi).
- **`slides/`** — Deck standalone, tidak di-generate Jekyll. Aset yang sama antar deck taruh di `slides/shared/` (jangan pakai folder berawalan `_`, Jekyll akan skip). Deck single-file (bundle base64) dibiarkan apa adanya.

### Images

- `images/` — Local static images (photos, QR codes)
- External images dari `raw.githubusercontent.com` — Dipakai untuk avatar dan event photos

## Naming Conventions

| Item | Convention | Example |
|------|-----------|---------|
| Slide files | `kebab-case.html` | `from-problem-to-product.html` |
| Slide metadata | `kebab-case.md` | `from-problem-to-product.md` |
| Images | Descriptive, spaces OK | `GDG-Sharing-2.webp` |
| CSS classes | `kebab-case` | `.cert-card`, `.slide-item` |
| CSS variables | `--kebab-case` | `--bg-primary`, `--accent` |
| Sections | Semantic class names | `.hero`, `.about`, `.certifications` |

## Architecture Decisions

1. **Landing page + talk pages** — Semua content utama di `_includes/home.html` (dirender di `/` dan `/id/`); halaman tambahan hanya `/talks/` dan `/talks/<slug>/` dari collection `_talks`. Nav link pakai `/#section` supaya jalan dari halaman manapun.
2. **Inline everything** — CSS dan JS langsung di layout file. Zero external requests untuk styling/scripts.
3. **No build pipeline** — Hanya Jekyll. No preprocessors, no bundlers.
4. **Slides are independent** — Setiap slide deck adalah standalone HTML. Tidak share CSS/JS dengan main site.
5. **Client-side data fetching** — Articles di-fetch via JS dari Dev.to API. Tidak di-generate saat build.
6. **Collection dengan output** — `_talks` collection `output: true`, permalink `/talks/:name/`, layout `talk` via `defaults` di `_config.yml`.

## How to Add New Content

### New Talk (dengan atau tanpa slides)
1. Kalau ada deck: taruh di `slides/<slug>.html` atau `slides/<slug>/` (multi-file; pakai `../shared/` untuk fonts/vendor yang sudah ada; jangan ikutkan PNG kalau sudah ada .webp, `tools/`, README)
2. Create `_talks/<slug>.md` — lihat front matter di atas
3. Kalau ada deck, buat thumbnail → `images/talks/<slug>.webp`:
   `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --window-size=1600,900 --virtual-time-budget=10000 --screenshot=shot.png http://localhost:8000/slides/<slug>/` lalu `cwebp -q 80 -resize 960 540 shot.png -o images/talks/<slug>.webp`
4. Otomatis muncul di homepage (4 terbaru), `/talks/`, sitemap, WebMCP `list_talks`. Update juga section Talks di `llms.txt`.

### New Certification Card
Add di `_includes/home.html` dalam `<section class="certifications">`:
```html
<div class="cert-card">
  <div class="cert-icon">🎖️</div>
  <h3>Certification Name</h3>
  <p>Issuer · Date</p>
</div>
```

### New Connect Link
Add di `_includes/home.html` dalam `<section class="connect">`:
```html
<a class="connect-link" href="URL" target="_blank" rel="noopener">EMOJI platform.com/username</a>
```

### Teks / FAQ Baru
- Setiap teks baru di homepage wajib ada versi EN dan ID.
- FAQ: edit `_data/faq.yml` saja. Halaman, schema, dan `llms.txt` ikut ter-update.
- Warna: pakai CSS variables (tema terang di `:root[data-theme="light"]`). `--accent` untuk teks/border, `--accent-fill` + `--on-accent` untuk tombol.

## Things to Preserve

- HTML structure dan class names di `_includes/home.html` — agent `update-badges-certs` depends on them
- Section order di landing page
- CSS variable names (design system)
- Dev.to API fetch logic di layout script
- JSON-LD structured data schema
- Open Graph dan Twitter Card meta tags
