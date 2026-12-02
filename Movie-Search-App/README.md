# 🎬 AWM Cinema – Movie & Series Search

A fast, responsive web app to browse and search movies and TV series, powered by the
[OMDb API](https://www.omdbapi.com/). Click any poster to open the title on IMDb.

![Screenshot](docs/screenshot.jpg)

## Features
- Two shelves (Top Series / Top Movies) with a random curated title on every visit
- Live search across both shelves; empty search returns to the curated shelves
- Infinite horizontal scroll with pagination, arrow buttons and keyboard support
- Loading skeletons, clear error messages and a **Retry** button
- Placeholder poster for missing/broken images
- Responsive layout, accessible markup (labels, ARIA live regions, focus styles) and reduced-motion support
- Zero dependencies – plain HTML, CSS and JavaScript

## Project structure
```
├── index.html
├── css/style.css
├── js/
│   ├── config.js      # API key & settings
│   └── app.js         # application logic
├── assets/            # background, icons, placeholder poster, favicon
└── docs/screenshot.jpg
```

## Getting started
1. Get a free key from <https://www.omdbapi.com/apikey.aspx>.
2. Put it in `js/config.js` (`OMDB_API_KEY`).
3. Open `index.html`, or serve the folder:
   ```bash
   python3 -m http.server 8000   # then visit http://localhost:8000
   ```

> **Security note:** this is a client-side app, so the API key is visible to anyone who opens
> DevTools. Use a free/rotatable key, and for production put the requests behind a small proxy.

## Credits
Data from [OMDb API](https://www.omdbapi.com/). © Ahmed AWM
