---
inclusion: always
---

# Product Overview

## What Is This

Personal landing page dan portfolio site untuk **Ifan Jaya Suswanto Zalukhu** — seorang Senior C# .NET Backend Engineer, Principal Engineer di SimpliDOTS, dan AWS Community Builder di bidang AI Engineering.

**Domain:** [www.ifanzalukhu97.com](https://www.ifanzalukhu97.com)

## Purpose

1. **Professional showcase** — Menampilkan expertise, certifications, tech stack, dan community involvement
2. **Content hub** — Menampilkan artikel terbaru dari Dev.to secara otomatis via API
3. **Presentation platform** — Hosting slide deck HTML untuk speaking engagements (conferences, workshops, meetups)
4. **Badge & certification tracker** — Menampilkan stats terbaru dari Credly, Google Cloud Skills Boost, AWS Skill Builder, Microsoft Learn

## Target Audience

- Recruiters dan hiring managers
- Fellow engineers dan community members
- Event organizers mencari speaker
- Students dan mentees

## Key Sections

| Section | Fungsi |
|---------|--------|
| Hero | Intro, tagline, CTA (email & LinkedIn) |
| About | Background singkat, experience summary |
| What I Do | 4 cards: Backend, AI/Automation, Cloud, Leadership |
| Speaking & Community | Photo grid + badges (AWS CB, GDG Speaker, AWS UG Co-organizer) |
| Recent Articles | Auto-fetch dari Dev.to API (4 artikel terbaru) |
| Talks & Slides | 4 talk terbaru dari `_talks/`, klik → `/talks/<slug>/`; semua talk di `/talks/` (per tahun, terbaru di atas) |
| Community & Volunteering | Foto komunitas + badge (AWS UG Medan, GDG, BWAI) |
| Tech Stack | Categorized pills (Backend, DB, AWS, Azure, DevOps, etc.) |
| Developer Card | daily.dev DevCard |
| Certifications & Badges | Cert cards + links ke profil platform |
| FAQ | Pertanyaan tentang .NET, n8n, generative AI, komunitas, kolaborasi (`_data/faq.yml`) |
| Connect | Links ke semua platform (LinkedIn, GitHub, Medium, etc.) |

## Business Objectives

- Meningkatkan professional visibility dan personal branding
- Menyediakan single source of truth untuk semua online presence
- Menunjukkan technical depth (certifications, community, articles)
- Mendukung speaking engagement dengan slide hosting

## Content Update Patterns

- **Certifications/Badges:** Di-update periodik via `/update-badges-certs` command
- **Articles:** Auto-fetch realtime dari Dev.to API (client-side JS)
- **Talks:** Metadata di `_talks/`, deck HTML (opsional) di `slides/`
- **General content:** Update manual di `_includes/home.html` (EN + ID)
