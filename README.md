# El Fara3na Sales: Hurghada property catalogue

A bilingual (Arabic / English) property catalogue for units for sale in Hurghada. It is a static, hash-routed site: a visitor browses projects, filters units, opens a unit page with its price, area, payment plan and floor plan, and contacts the owner on WhatsApp. The catalogue is also editable through a small admin panel.

**Live:** https://el-fara3na.pages.dev

## What it does

- Three projects in one catalogue (Vestora Plaza, Magawish, Jawhara) with 91 units in `data/units.json`. Every unit carries a code, project, block, floor, area, bedroom count, unit type, price, status and availability, location text, and payment plan.
- Routes: `#/projects`, `#/project/<id>`, `#/units`, `#/unit/<code>`, `#/about`. Each unit has its own URL, a share button and a WhatsApp link that carries the unit details.
- Bilingual UI. All interface copy lives in `assets/js/i18n.js` (`ar` and `en`), and the data itself is bilingual field by field, so switching language never leaves half the page in the other language.
- Payment plan visualiser: `assets/js/vestora-plan.js` holds the floor plan geometry for Vestora Plaza, and the page draws the unit's zone on the plan and lays out the down payment and instalments.
- Live data: the page renders from `data/units.json` first, then swaps in rows from Supabase (`public.units`) and syncs Vestora availability from `public.vestora_units`. A unit marked sold there is removed from the site completely. Every request is time-boxed, so a slow database never blocks the page.
- Admin panel at `admin.html` (noindex): Supabase sign-in, then create, edit and delete units through the REST API.
- Self-hosted Cairo webfonts, hand-written CSS, no framework and no build step.

## Repository layout

```
index.html                  catalogue shell and metadata
admin.html                  admin panel (sign-in + unit CRUD)
assets/css/style.css        all styling
assets/js/app.js            router, rendering, filters, WhatsApp and share links
assets/js/i18n.js           Arabic and English interface copy
assets/js/vestora-plan.js   Vestora Plaza floor plan geometry
assets/fonts/               Cairo webfonts (Arabic and Latin subsets)
assets/img/                 logo, favicon, share image, Vestora plan image
data/units.json             the catalogue: site settings, projects, units
```

## How it is built

Plain HTML, CSS and JavaScript. No bundler, no `package.json`, no server code. The site reads two Supabase tables with the project's **publishable** key, which is meant to be shipped in client code; write access and row access are expected to be constrained by Supabase row-level security. The admin panel authenticates through Supabase auth (`auth/v1`) before it can write.

## Running it locally

```
python3 -m http.server 8080
```

Then open `http://localhost:8080/`. The page works from `data/units.json` alone; the Supabase calls fail silently when there is no network.

## Deployment

Deployed on Cloudflare Pages as a direct upload (`el-fara3na.pages.dev`). Any static host works, since there is no server-side rendering and no rewrite rule beyond the single-page fallback to `index.html`.

## Notes

- This is the deployed static site. The `EL-Fra3na-Properties` repository is a different codebase (a Node.js and SQLite app), so the two are kept apart.
- Prices, unit availability and the contact number are the owner's live sales data.
