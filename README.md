# declanfmcgrath.github.io

Source for my personal site.

Notes to self:

- `config.js` has name, email, links and the section toggles. Setting a
  section to `false` removes it from the nav and from the home page.
- The home page (`index.html`) is one scroll: About, Research, Writing &
  talks, Teaching. CV, Misc and Papers are pages of their own (`cv.html`,
  `misc.html`, `papers.html`). Each section or page has a commented-out
  template to copy when adding an entry.
- `notes.html` and `teaching.html` only redirect old links to the matching
  section of the home page. Leave them in place.
- Colours are at the top of `assets/style.css`. `assets/site.js` builds the
  header and footer, leave it alone.
- `assets/figures.js` draws the figure in the right margin of the home page.
  A different one is picked on each visit; the list is at the top of that
  file, with the settings for how faint and slow it is. To turn it off, delete its `<script>` line at the bottom of
  `index.html`.
- PDFs go in `files/` (cv.pdf, msc-thesis.pdf). A photo at
  `assets/portrait.jpg` shows on the home page if present
