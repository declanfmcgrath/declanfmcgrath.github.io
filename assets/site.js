// Builds the shared header, nav and footer on every page from config.js.
// Sections switched off in SITE.sections disappear from the nav everywhere.

(function () {
  // Items with an "anchor" are sections of the home page; items with an
  // "href" are pages of their own.
  const NAV_ITEMS = [
    { key: "home",     label: "About",           anchor: "top", always: true },
    { key: "research", label: "Research",        anchor: "research" },
    { key: "notes",    label: "Writing, Talks & Video", anchor: "writing" },
    { key: "teaching", label: "Teaching",        anchor: "teaching" },
    { key: "papers",   label: "Papers",          href: "papers.html" },
    { key: "cv",       label: "CV",              href: "cv.html" },
    { key: "misc",     label: "Misc",            href: "misc.html" },
  ];

  const page = document.body.dataset.page || "home";
  const onHome = page === "home";

  // ----- header -----
  const header = document.createElement("header");
  const shown = NAV_ITEMS.filter(item => item.always || SITE.sections[item.key]);
  const link = item => {
    if (item.anchor) {
      const href = onHome ? `#${item.anchor}`
        : (item.anchor === "top" ? "index.html" : `index.html#${item.anchor}`);
      return `<a href="${href}"${onHome ? ` data-spy="${item.anchor}"` : ""}>${item.label}</a>`;
    }
    return `<a href="${item.href}"${item.key === page ? ' class="current"' : ""}>${item.label}</a>`;
  };
  const sections = shown.filter(item => item.anchor).map(link).join("");
  const pages = shown.filter(item => item.href).map(link).join("");
  const links = sections + (pages ? '<span class="nav-sep"></span>' + pages : "");

  header.innerHTML =
    `<div class="wrap header-inner">
       <a class="site-name" href="index.html">${SITE.name}</a>
       <nav>${links}<button class="theme-toggle" type="button"
         aria-label="Toggle light/dark mode" title="Toggle light/dark mode"></button></nav>
     </div>`;
  document.body.prepend(header);

  // ----- favicon -----
  const fav = document.createElement("link");
  fav.rel = "icon";
  fav.href = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<rect width="64" height="64" rx="14" fill="#7d2e2b"/>' +
    '<text x="32" y="45" font-family="Georgia,serif" font-size="38" fill="#faf7f2" text-anchor="middle">D</text></svg>');
  document.head.append(fav);

  // ----- light/dark toggle -----
  const toggle = header.querySelector(".theme-toggle");
  const theme = () =>
    document.documentElement.dataset.theme ||
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const paint = () => { toggle.textContent = theme() === "dark" ? "☀" : "☾"; };
  paint();
  toggle.addEventListener("click", () => {
    const next = theme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
    paint();
  });

  // ----- footer -----
  const footer = document.createElement("footer");
  const year = new Date().getFullYear();
  const parts = [];
  if (SITE.github)
    parts.push(`<a href="https://github.com/${SITE.github}">GitHub</a>`);
  footer.innerHTML =
    `<div class="wrap">
       <span>© ${year} ${SITE.name}</span>
       <span>${parts.join(" · ")}</span>
     </div>`;
  document.body.append(footer);

  // ----- hide home-page sections that are toggled off -----
  document.querySelectorAll("[data-section]").forEach(el => {
    if (!SITE.sections[el.dataset.section]) el.remove();
  });

  // ----- home page: underline the section being read -----
  const spies = [...header.querySelectorAll("nav a[data-spy]")]
    .map(a => ({ a, el: document.getElementById(a.dataset.spy) }))
    .filter(s => s.el);
  if (spies.length) {
    const spy = () => {
      const y = window.scrollY + header.offsetHeight + 90;
      let cur = 0;
      spies.forEach((s, i) => {
        if (s.el.getBoundingClientRect().top + window.scrollY <= y) cur = i;
      });
      if (window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 4) cur = spies.length - 1;
      spies.forEach((s, i) => s.a.classList.toggle("current", i === cur));
    };
    window.addEventListener("scroll", spy, { passive: true });
    window.addEventListener("resize", spy);
    spy();
  }

  // ----- contact row (home page) -----
  const contact = document.querySelector(".contact");
  if (contact) {
    const items = [];
    if (SITE.email)
      items.push(`<li><span class="label">Email</span><a href="mailto:${SITE.email}">${SITE.email}</a></li>`);
    if (SITE.kcl)
      items.push(`<li><span class="label">King&rsquo;s</span><a href="${SITE.kcl}">profile</a></li>`);
    if (SITE.arxiv)
      items.push(`<li><span class="label">arXiv</span><a href="${SITE.arxiv}">profile</a></li>`);
    if (SITE.linkedin)
      items.push(`<li><span class="label">LinkedIn</span><a href="${SITE.linkedin}">profile</a></li>`);
    contact.innerHTML = items.join("");
  }
})();
