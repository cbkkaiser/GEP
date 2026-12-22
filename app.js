"use strict";

const CM = window.GEP_CONTENT_MANAGER;
const TITLE_KEYS = new Set(["heroTitle", "storyTitle", "programTitle", "reviewTitle", "partnersTitle", "testimonialsTitle"]);
const TIER_ORDER = ["gold", "purple", "incubator"];

function getSiteData() {
  try {
    return CM.readState();
  } catch (error) {
    console.error("Could not read saved GEP program data.", error);
    return CM.createDefaultState();
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// "A | B | C" lines from the content manager → arrays of trimmed parts.
function parseLines(text) {
  return String(text || "")
    .split("\n")
    .map((line) => line.split("|").map((part) => part.trim()))
    .filter((parts) => parts[0]);
}

function safeImage(path) {
  return /^(assets\/[\w\-./]+|https:\/\/\S+)$/.test(path || "") ? path : "";
}

function safeLink(url) {
  return /^https?:\/\/\S+$/.test(url || "") ? url : "";
}

function statusLabel(program) {
  if (program.status === "completed") return "Completed";
  return program.year > new Date().getFullYear() ? "Upcoming" : "Current";
}

function applyContent(content) {
  document.querySelectorAll("[data-content]").forEach((element) => {
    const key = element.dataset.content;
    if (!Object.prototype.hasOwnProperty.call(content, key)) return;
    const value = content[key] || "";
    element.textContent = value;
    if (TITLE_KEYS.has(key)) {
      const parts = value.split("\n");
      if (parts.length > 1) {
        const emphasis = el("strong", "", parts.slice(1).join(" "));
        element.replaceChildren(document.createTextNode(parts[0]), document.createElement("br"), emphasis);
      }
    }
  });
  document.querySelectorAll("[data-hide-empty]").forEach((section) => {
    const fields = [...section.querySelectorAll("[data-content]")];
    section.hidden = fields.length > 0 && fields.every((field) => !field.textContent.trim());
  });
}

function setText(selector, value) {
  document.querySelectorAll(selector).forEach((element) => {
    element.textContent = value;
  });
}

/* ---------- Navigation ---------- */

function buildProgramMenu(programs, activeYear) {
  document.querySelectorAll("[data-program-menu]").forEach((menu) => {
    menu.replaceChildren();
    for (const program of programs) {
      const link = el("a");
      link.href = `program.html?year=${program.year}`;
      link.append(`${program.year} program `, el("span", "", statusLabel(program)));
      if (program.year === activeYear) link.setAttribute("aria-current", "page");
      const item = el("li");
      item.append(link);
      menu.append(item);
    }
  });
}

function setUpMenu() {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#primary-nav");
  if (!toggle || !nav) return;
  toggle.addEventListener("click", () => {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    nav.classList.toggle("is-open", !expanded);
  });
  nav.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.closest("a")) {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    }
  });
}

function setUpDropdowns() {
  const canHover = window.matchMedia("(hover: hover) and (min-width: 761px)");
  document.querySelectorAll(".nav-drop").forEach((drop) => {
    const button = drop.querySelector(".nav-drop-toggle");
    const menu = drop.querySelector(".nav-drop-menu");
    if (!button || !menu) return;
    let closeTimer;
    const setOpen = (open) => {
      window.clearTimeout(closeTimer);
      menu.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
    };
    button.addEventListener("click", () => setOpen(menu.hidden));
    menu.addEventListener("click", (event) => {
      if (event.target instanceof HTMLElement && event.target.closest("a")) setOpen(false);
    });
    drop.addEventListener("mouseenter", () => { if (canHover.matches) setOpen(true); });
    drop.addEventListener("mouseleave", () => {
      if (canHover.matches) closeTimer = window.setTimeout(() => setOpen(false), 150);
    });
    document.addEventListener("click", (event) => {
      if (!drop.contains(event.target)) setOpen(false);
    });
    drop.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.focus();
      }
    });
  });
}

/* ---------- Shared builders ---------- */

function buildSessionRow(session) {
  const item = el("li");
  item.append(el("span", "month", session.month), el("h3", "", session.title));
  if (session.body) item.append(el("p", "", session.body));
  return item;
}

function buildTimelineSession(session, index) {
  const [monthPart, ...tagParts] = String(session.month || "").split("·").map((part) => part.trim());
  const tag = tagParts.join(" · ");
  const parts = String(session.body || "").split("·").map((part) => part.trim()).filter(Boolean);
  const durationAt = parts.findIndex((part) => /^\d+\s*min\b/i.test(part));
  const description = (durationAt === -1 ? parts : parts.slice(0, durationAt)).join(" · ");
  const duration = durationAt === -1 ? "" : parts.slice(durationAt).join(" · ");

  const item = el("li", `timeline-card timeline-card-${index + 1}`);
  const head = el("div", "timeline-head");
  head.append(el("span", "timeline-label", tag ? `★ ${tag}` : `Session ${index + 1}`));
  const month = el("span", "timeline-month", monthPart.slice(0, 3));
  month.title = monthPart;
  head.append(month);
  const body = el("div", "timeline-body");
  body.append(el("h3", "", session.title));
  if (description) body.append(el("p", "", description));
  if (duration) body.append(el("span", "timeline-duration", duration));
  item.append(head, body);
  return item;
}

function buildTestimonial(parts) {
  const quote = parts.length > 1 ? parts.slice(1).join(" | ") : parts[0];
  const theme = parts.length > 1 ? parts[0] : "";
  const item = el("li", "testimonial-card");
  if (theme) item.append(el("span", "testimonial-theme", theme));
  item.append(el("blockquote", "", `“${quote}”`));
  return item;
}

function buildPerson([name, role, organization, photo, linkedin]) {
  const item = el("li", "person");
  const image = safeImage(photo);
  if (image) {
    const img = el("img", "person-photo");
    img.src = image;
    img.alt = "";
    img.loading = "lazy";
    item.append(img);
  } else {
    const initials = name.split(/\s+/).filter((word) => /^[A-Za-zÀ-ž]/.test(word)).map((word) => word[0]).slice(0, 2).join("");
    item.append(el("span", "person-initials", initials.toUpperCase()));
  }
  item.append(el("h3", "", name));
  if (role) item.append(el("p", "", role));
  if (organization) item.append(el("p", "person-org", organization));
  const profile = linkedinLink(linkedin, name);
  if (profile) item.append(profile);
  return item;
}

function linkedinLink(url, name) {
  const href = /^https:\/\/(www\.)?linkedin\.com\/\S+$/.test(url || "") ? url : "";
  if (!href) return null;
  const link = el("a", "linkedin-link", "LinkedIn");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", `${name} on LinkedIn`);
  return link;
}

function buildSponsorLogo([, name, logo, website]) {
  const item = el("li");
  const image = safeImage(logo);
  let content;
  if (image) {
    content = el("img");
    content.src = image;
    content.alt = name;
    content.loading = "lazy";
  } else {
    content = el("span", "sponsor-name", name);
  }
  const href = safeLink(website);
  if (href) {
    const link = el("a");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.append(content);
    item.append(link);
  } else {
    item.append(content);
  }
  return item;
}

function groupSponsors(text) {
  const groups = new Map();
  for (const parts of parseLines(text)) {
    if (parts.length < 2) parts.unshift("Sponsor");
    const tier = parts[0];
    const key = tier.toLowerCase();
    if (!groups.has(key)) groups.set(key, { tier, sponsors: [] });
    groups.get(key).sponsors.push(parts);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => {
      const rank = (key) => (TIER_ORDER.includes(key) ? TIER_ORDER.indexOf(key) : TIER_ORDER.length);
      return rank(a) - rank(b);
    })
    .map(([key, group]) => ({ key, ...group }));
}

/* ---------- Pages ---------- */

function renderHome(state, completed) {
  const latest = completed[0];
  document.querySelectorAll("[data-cohort-teaser]").forEach((element) => {
    element.hidden = !latest;
  });
  document.querySelectorAll("[data-cohort-link]").forEach((link) => {
    if (latest) link.href = `program.html?year=${latest.year}#cohort`;
  });
  setText("[data-cohort-year]", latest ? String(latest.year) : "");
  document.querySelectorAll("[data-testimonials-link]").forEach((link) => {
    if (latest) link.href = `program.html?year=${latest.year}#testimonials`;
  });
  const testimonials = latest ? parseLines(latest.fields.testimonials) : [];
  document.querySelectorAll("[data-testimonials-pick]").forEach((list) => {
    const wanted = list.dataset.testimonialsPick.split("|").map((theme) => theme.trim().toLowerCase());
    let picked = testimonials.filter((parts) => parts.length > 1 && wanted.includes(parts[0].toLowerCase()));
    if (picked.length < 3) picked = picked.concat(testimonials.filter((parts) => !picked.includes(parts))).slice(0, 3);
    list.replaceChildren(...picked.map(buildTestimonial));
    list.hidden = picked.length === 0;
  });
}

function renderProgramPage(state, programs, current) {
  const params = new URLSearchParams(window.location.search);
  const requested = Number(params.get("year"));
  const program = programs.find((item) => item.year === requested) || current || programs[0];
  if (!program) return;
  const fields = program.fields;
  const content = { ...window.GEP_DEFAULT_CONTENT, ...state.siteContent, ...fields };
  applyContent(content);

  document.title = `GEP ${program.year} program | GEP`;
  setText("[data-program-year]", String(program.year));
  document.querySelectorAll("[data-program-dates-wrap]").forEach((element) => {
    element.hidden = !fields.programDates.trim();
  });
  buildProgramMenu(programs, program.year);

  const isPast = program.status === "completed";
  document.querySelectorAll("[data-notify-prefix]").forEach((element) => {
    element.textContent = isPast ? "This program has been completed." : "";
    element.hidden = !isPast;
  });
  setText("[data-notify-label]", "Notify me when program selection begins (March)");
  document.querySelectorAll("[data-hero-actions]").forEach((element) => {
    element.hidden = isPast;
  });

  document.querySelectorAll("[data-year-switch]").forEach((nav) => {
    nav.replaceChildren();
    for (const item of programs) {
      const link = el("a", "", `${item.year} · ${statusLabel(item)}`);
      link.href = `program.html?year=${item.year}`;
      if (item === program) link.setAttribute("aria-current", "page");
      nav.append(link);
    }
  });

  const sessions = [1, 2, 3, 4, 5, 6]
    .map((n) => ({ month: fields[`session${n}Month`], title: fields[`session${n}Title`], body: fields[`session${n}Body`] }))
    .filter((session) => session.title.trim());
  const timeline = !isPast;
  document.querySelectorAll("[data-sessions]").forEach((list) => {
    list.classList.toggle("sessions-timeline", timeline);
    list.replaceChildren(...sessions.map((session, index) => timeline ? buildTimelineSession(session, index) : buildSessionRow(session)));
  });
  document.querySelectorAll("[data-sessions-section]").forEach((section) => {
    section.hidden = sessions.length === 0;
  });
  document.querySelectorAll("[data-circles-row]").forEach((row) => {
    row.hidden = !timeline || sessions.length === 0;
  });

  const speakers = parseLines(fields.speakers);
  document.querySelectorAll("[data-speakers]").forEach((list) => {
    list.replaceChildren(...speakers.map(buildPerson));
  });
  document.querySelectorAll("[data-speakers-section]").forEach((section) => {
    section.hidden = speakers.length === 0;
  });

  const hasCohort = program.status === "completed" && CM.cohortKeys.some((key) => fields[key].trim());
  document.querySelectorAll("[data-cohort-section]").forEach((section) => {
    section.hidden = !hasCohort;
  });

  const testimonials = parseLines(fields.testimonials);
  document.querySelectorAll("[data-testimonials]").forEach((list) => {
    list.replaceChildren(...testimonials.map(buildTestimonial));
  });
  document.querySelectorAll("[data-testimonials-section]").forEach((section) => {
    section.hidden = testimonials.length === 0;
  });

  const sponsors = parseLines(fields.sponsors);
  document.querySelectorAll("[data-program-sponsors]").forEach((list) => {
    list.replaceChildren(...sponsors.map((parts) => buildSponsorLogo(parts.length < 2 ? ["", ...parts] : parts)));
  });
  document.querySelectorAll("[data-program-sponsors-section]").forEach((section) => {
    section.hidden = sponsors.length === 0;
  });
  document.querySelectorAll("[data-sponsors-link]").forEach((link) => {
    link.href = `sponsors.html?year=${program.year}`;
  });
}

function renderTeamStack(state) {
  const people = [...parseLines(state.siteContent.leadershipTeam), ...parseLines(state.siteContent.programTeam)];
  document.querySelectorAll("[data-team-stack]").forEach((list) => {
    const items = people.map(([name, , , photo]) => {
      const image = safeImage(photo);
      if (!image) return null;
      const item = el("li", "team-stack-item");
      const img = el("img");
      img.src = image;
      img.alt = name;
      img.title = name;
      img.loading = "lazy";
      img.width = 160;
      img.height = 160;
      item.append(img);
      return item;
    }).filter(Boolean);
    list.replaceChildren(...items);
    const section = list.closest("section");
    if (section) section.hidden = items.length === 0;
  });
}

function renderAbout(state) {
  const groups = [
    ["[data-leadership]", parseLines(state.siteContent.leadershipTeam)],
    ["[data-program-team]", parseLines(state.siteContent.programTeam)]
  ];
  let total = 0;
  groups.forEach(([selector, people]) => {
    total += people.length;
    document.querySelectorAll(selector).forEach((list) => {
      list.replaceChildren(...people.map(buildPerson));
      const group = list.closest("[data-team-group]");
      if (group) group.hidden = people.length === 0;
    });
  });
  const section = document.getElementById("leadership");
  if (section) section.hidden = total === 0;
}

function renderSponsorPanel(panel, program, current) {
  panel.replaceChildren();
  const groups = groupSponsors(program.fields.sponsors);
  if (!groups.length) {
    const empty = el("div", "sponsor-empty");
    empty.append(el("strong", "", `${program.year} Sponsorship Opportunities`));
    const text = el("p", "", "We are actively seeking sponsors to support talented entrepreneurs in joining GEP. ");
    const link = el("a", "text-link", "Become a sponsor");
    link.href = "#become-a-sponsor";
    text.append(link);
    empty.append(text);
    panel.append(empty);
    return;
  }
  const tiers = el("div", "sponsor-tiers");
  const sideBySide = groups.filter((group) => group.key === "gold" || group.key === "purple").length === 2;
  for (const group of groups) {
    const box = el("section", `sponsor-tier tier-${group.key.replace(/[^a-z]/g, "")}`);
    if (!sideBySide || (group.key !== "gold" && group.key !== "purple")) box.classList.add("sponsor-tier-wide");
    box.setAttribute("aria-label", `${group.tier} sponsors`);
    box.append(el("span", "sponsor-tier-label", `✦ ${group.tier}`));
    const list = el("ul", "sponsor-logos");
    list.append(...group.sponsors.map(buildSponsorLogo));
    box.append(list);
    tiers.append(box);
  }
  panel.append(tiers);
}

function renderSponsorsPage(state, programs, current) {
  const tabs = document.querySelector("[data-sponsor-tabs]");
  const panel = document.querySelector("[data-sponsor-panel]");
  if (tabs && panel && programs.length) {
    const params = new URLSearchParams(window.location.search);
    const requested = programs.find((item) => item.year === Number(params.get("year")));
    const withSponsors = programs.filter((item) => parseLines(item.fields.sponsors).length);
    let selected = requested || (current && parseLines(current.fields.sponsors).length ? current : withSponsors[0] || current || programs[0]);
    const buttons = [];
    const select = (program, focus) => {
      selected = program;
      for (const button of buttons) {
        const active = button.dataset.year === String(program.year);
        button.setAttribute("aria-selected", String(active));
        button.tabIndex = active ? 0 : -1;
        if (active && focus) button.focus();
      }
      renderSponsorPanel(panel, program, current);
    };
    tabs.replaceChildren();
    panel.id = "sponsor-panel";
    panel.setAttribute("role", "tabpanel");
    programs.forEach((program, index) => {
      const button = el("button", "", `${program.year} · ${statusLabel(program)}`);
      button.type = "button";
      button.id = `sponsor-tab-${program.year}`;
      button.dataset.year = String(program.year);
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", "sponsor-panel");
      button.addEventListener("click", () => select(program));
      button.addEventListener("keydown", (event) => {
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (step) select(programs[(index + step + programs.length) % programs.length], true);
      });
      buttons.push(button);
      tabs.append(button);
    });
    select(selected);
  }
}

/* ---------- External form links (Brevo) ---------- */

// Paste the Brevo form URLs here. Until a URL is set, the button opens an email to info@gep-program.com.
const FORM_LINKS = {
  interest: "https://324515e7.sibforms.com/serve/MUIFAGrx2fekMtXaQm9DV35rz2ZQcOL8SxrbjEzFYkStZdpUAVxzFhH0VwPqIWXl5q5cqgvsAAT-ZkFr4knFpqn-53t1dgyoMJtYEWJ3Nv9OnsPvcGjmpx9hQwRtVgfWkU2AkG3COIuF1mrj7-gsoUDhhf_WANXoaGlNgVtnbu9qspmOBEutfYq-DMQrEUwXQ4lL234bykDxJszzhA==",
  sponsor: "https://324515e7.sibforms.com/serve/MUIFAKYYZSoc1RyBLEthIEXkFsuG4KoWwzYlDpfax2H3JVCd5n62CMUWVn0NRgB8ZDSBfTmIVnXmU7UqFT6n6Alh-_5j0NHH8qw4ojBpBK0AzO3M-6PHcq1w3ZgN8BSKByyKHKbePdOOL6b2lTBiNPGh8TTDLrlA2JGKPTHvWXbXjz9w8wGC0iEQhEIsuGb7A3cVQlIuui5rJskqvA==",
  notify: "https://324515e7.sibforms.com/serve/MUIFAGobP7i6RvPoRBYTD253NHNEP08Jzc71wF4xVz1ffaNCYSDfxzgR9ihy_vvgtdF3p8LB2JZMMxMhE3-3Xa58GEgIEQ1PyGNA_goNsnwOWLRyKLJjOaDPS1ksZmRHGToxI7fjs7p-_OAoi6YkOI5P0RwS_o8wFjI3j7oibu_LHsWeICYKbPaNPvLefolEaX3vCNBaY4on7Fc25Q=="
};

function setUpFormLinks() {
  document.querySelectorAll("[data-form-link]").forEach((link) => {
    const url = FORM_LINKS[link.dataset.formLink];
    if (!/^https:\/\//.test(url || "")) return;
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });
}

/* ---------- Start ---------- */

function renderSite() {
  const state = getSiteData();
  const programs = state.programs
    .filter((program) => program.status !== "draft")
    .sort((a, b) => b.year - a.year);
  const current = programs.find((program) => program.id === state.currentProgramId);
  const completed = programs.filter((program) => program.status === "completed");
  const page = document.body.dataset.page;

  buildProgramMenu(programs, null);

  if (page !== "program") {
    const content = { ...window.GEP_DEFAULT_CONTENT, ...state.siteContent, ...(current ? current.fields : {}) };
    for (const key of CM.cohortKeys) content[key] = completed[0] ? completed[0].fields[key] : "";
    applyContent(content);
  }
  if (page === "index") renderHome(state, completed);
  if (page === "program") renderProgramPage(state, programs, current);
  if (page === "about") renderAbout(state);
  renderTeamStack(state);
  if (page === "sponsors") renderSponsorsPage(state, programs, current);

  setText("[data-current-year]", current ? String(current.year) : "");
  setUpFormLinks();

  if (window.location.hash) {
    const target = document.querySelector(window.location.hash);
    if (target) target.scrollIntoView();
  }
}

renderSite();
setUpMenu();
setUpDropdowns();
const yearElement = document.querySelector("#current-year");
if (yearElement) yearElement.textContent = String(new Date().getFullYear());
