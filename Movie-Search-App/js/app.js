"use strict";

const { OMDB_API_KEY, OMDB_URL, PLACEHOLDER } = window.APP_CONFIG;
const PAGE_SIZE = 10;       // OMDb always returns 10 results per page
const PRELOAD_DISTANCE = 400; // px from the end of the track that triggers the next page

const POPULAR = {
  movie: ["The Shawshank Redemption", "The Godfather", "The Dark Knight", "Inception", "Fight Club",
          "The Matrix", "Interstellar", "Avengers: Endgame", "The Batman", "Joker", "Gladiator", "Titanic"],
  series: ["Game of Thrones", "Breaking Bad", "Better Call Saul", "Stranger Things", "The Walking Dead",
           "The Sopranos", "Friends", "The Office", "Sherlock", "Chernobyl", "The Crown", "Dark"],
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/* One state object per shelf. */
const shelves = [
  { type: "series", label: "Series", defaultTitle: "Top Series" },
  { type: "movie",  label: "Movies", defaultTitle: "Top Movies" },
].map((s, i) => ({
  ...s,
  query: pick(POPULAR[s.type]),
  page: 1,
  loading: false,
  done: false,
  seen: new Set(),
  controller: null, // AbortController of the in-flight request
  track: document.getElementById(`track-${i}`),
  status: document.getElementById(`status-${i}`),
  title: document.getElementById(`title-${i}`),
}));

const form = document.getElementById("searchForm");
const input = document.getElementById("searchInput");
document.getElementById("copyright").textContent =
  `Ahmed AWM © ${new Date().getFullYear()} – All rights reserved`;

/* ---------- Data ---------- */

async function loadMore(shelf) {
  if (shelf.loading || shelf.done) return;
  if (!OMDB_API_KEY) {
    shelf.status.textContent = "Missing OMDb API key. Set OMDB_API_KEY in js/config.js.";
    return;
  }

  shelf.loading = true;
  shelf.controller = new AbortController();
  const { signal } = shelf.controller;
  setStatus(shelf, "Loading…");
  if (!shelf.seen.size) showSkeletons(shelf);

  const params = new URLSearchParams({
    apikey: OMDB_API_KEY, s: shelf.query, type: shelf.type, page: shelf.page,
  });

  try {
    const res = await fetch(`${OMDB_URL}?${params}`, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (data.Response === "False") {
      shelf.done = true;
      clearSkeletons(shelf);
      if (shelf.seen.size) return setStatus(shelf, "");
      // OMDb returns readable messages ("Movie not found!", "Too many results.", "Invalid API key!")
      const notFound = /not found/i.test(data.Error || "");
      return setStatus(shelf, notFound ? `No results found for “${shelf.query}”.` : data.Error || "Something went wrong.");
    }

    clearSkeletons(shelf);
    render(shelf, data.Search);
    shelf.page += 1;
    shelf.done = shelf.page > Math.ceil(Number(data.totalResults) / PAGE_SIZE);
    setStatus(shelf, "");
  } catch (err) {
    if (err.name === "AbortError") return; // a newer search replaced this request
    console.error(err);
    clearSkeletons(shelf);
    showError(shelf);
  } finally {
    // Only the request that is still current may release the lock.
    if (shelf.controller && shelf.controller.signal === signal) {
      shelf.loading = false;
      fillIfShort(shelf);
    }
  }
}

/* If the loaded cards don't overflow the track (wide screens), keep loading
   so the user can scroll and infinite scroll can kick in. */
function fillIfShort(shelf) {
  const { track } = shelf;
  if (!shelf.done && !shelf.loading && shelf.seen.size && track.scrollWidth <= track.clientWidth + PRELOAD_DISTANCE) {
    loadMore(shelf);
  }
}

/* ---------- Rendering ---------- */

function render(shelf, items) {
  const frag = document.createDocumentFragment();
  for (const m of items) {
    if (shelf.seen.has(m.imdbID)) continue;
    shelf.seen.add(m.imdbID);

    const card = document.createElement("a");
    card.className = "card";
    card.href = `https://www.imdb.com/title/${encodeURIComponent(m.imdbID)}/`;
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    card.title = `${m.Title} (${m.Year})`;

    const img = document.createElement("img");
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = `${m.Title} poster`;
    img.src = m.Poster && m.Poster !== "N/A" ? m.Poster : PLACEHOLDER;
    img.onerror = () => { img.onerror = null; img.src = PLACEHOLDER; };

    const caption = document.createElement("span");
    caption.className = "caption";
    const t = document.createElement("strong");
    t.textContent = m.Title;
    const y = document.createElement("small");
    y.textContent = m.Year;
    caption.append(t, y);

    card.append(img, caption);
    frag.append(card);
  }
  shelf.track.append(frag);
}

function showSkeletons(shelf, count = 6) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const sk = document.createElement("div");
    sk.className = "card skeleton";
    sk.setAttribute("aria-hidden", "true");
    frag.append(sk);
  }
  shelf.track.append(frag);
}

function clearSkeletons(shelf) {
  shelf.track.querySelectorAll(".skeleton").forEach((el) => el.remove());
}

function setStatus(shelf, text) {
  shelf.status.replaceChildren(document.createTextNode(text));
}

function showError(shelf) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "retry";
  btn.textContent = "Retry";
  btn.addEventListener("click", () => loadMore(shelf));
  shelf.status.replaceChildren(
    document.createTextNode("Could not load titles. Check your connection. "), btn);
}

/* ---------- Search ---------- */

function resetShelf(shelf, query, title) {
  if (shelf.controller) shelf.controller.abort(); // drop any in-flight request
  Object.assign(shelf, { query, page: 1, done: false, loading: false, controller: null });
  shelf.seen.clear();
  shelf.track.replaceChildren();
  shelf.track.scrollLeft = 0;
  shelf.title.textContent = title;
  setStatus(shelf, "");
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = input.value.trim();
  for (const s of shelves) {
    if (q) {
      resetShelf(s, q, `${s.label}: “${q}”`);
    } else {
      // Empty search → back to the curated shelves
      resetShelf(s, pick(POPULAR[s.type]), s.defaultTitle);
    }
    loadMore(s);
  }
});

/* ---------- Arrows + infinite scroll ---------- */

document.querySelectorAll(".shelf").forEach((section, i) => {
  const shelf = shelves[i];
  section.querySelectorAll(".arrow").forEach((btn) =>
    btn.addEventListener("click", () =>
      shelf.track.scrollBy({ left: Number(btn.dataset.dir) * shelf.track.clientWidth * 0.8, behavior: "smooth" })));

  shelf.track.addEventListener("scroll", () => {
    const { scrollLeft, clientWidth, scrollWidth } = shelf.track;
    if (scrollLeft + clientWidth >= scrollWidth - PRELOAD_DISTANCE) loadMore(shelf);
  }, { passive: true });
});

shelves.forEach(loadMore);
