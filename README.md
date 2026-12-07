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
- `assets/figures.js` draws a figure in the right margin of the home page.
  It is switched off at present. To turn it back on, add the line
  `<script src="assets/figures.js"></script>` after the `site.js` line at the
  bottom of `index.html`.
- The Misc page has three parts. "Figures" is drawn by `assets/gallery.js`:
  one `<figure class="fig" data-k="name">` card per figure in `misc.html`.
  "Things to play with" is drawn by `assets/toys.js`: one
  `<section class="play" id="play-...">` per toy, and deleting a section
  from `misc.html` removes that toy. The holonomy playdough is the script
  inside `misc.html` itself.
- PDFs go in `files/` (cv.pdf, msc-thesis.pdf). A photo at
  `assets/portrait.jpg` shows on the home page if present
