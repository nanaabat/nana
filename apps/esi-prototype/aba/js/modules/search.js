/* ============ SEARCH-ONLY STATE ============ */
const S_SEARCH = {
  history: [],
  results: [],
  activeIndex: 0,
  zoom: 1               // same UX as generation
};

// Update sidebars based on AI analysis of selected image
function updateSearchSidebars(searchResult) {
  // Get AI analysis for this image
  const analysis = searchImageAgent.analyzeSearchImage(searchResult);

  // Update left sidebar (contextual options)
  const leftBar = document.getElementById('searchContextBar');
  leftBar.innerHTML = '';

  analysis.suggestedOptions.forEach(option => {
    const btn = document.createElement('button');
    btn.className = 'context-option-icon';
    btn.setAttribute('data-tooltip', option.tooltip);
    btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
    btn.onclick = () => handleContextAction(option.action, searchResult);
    leftBar.appendChild(btn);
  });

  // Update right sidebar (media options)
  const rightBar = document.getElementById('searchMediaBar');
  rightBar.innerHTML = '';

  const mediaOptions = searchImageAgent.generateMediaOptions(searchResult);
  mediaOptions.forEach(option => {
    const btn = document.createElement('button');
    btn.className = 'image-option-icon';
    btn.setAttribute('data-tooltip', option.tooltip);
    btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
    btn.onclick = () => handleMediaAction(option.action, searchResult);
    rightBar.appendChild(btn);
  });

  // Re-initialize tooltips
  initTooltips();
}


// Handle clicks on left sidebar (contextual) options
function handleContextAction(action, result) {
  switch (action) {
    case 'generatePlans':
      generateAIPlans(result);
      break;
    case 'generateSections':
      generateAISections(result);
      break;
    case 'viewPlans':
      showExistingPlans(result);
      break;
    // Add more cases as needed
  }
}

// Handle clicks on right sidebar (media) options
function handleMediaAction(action, result) {
  switch (action) {
    case 'showVideos':
      showVideo(result);
      break;
    case 'showArticles':
      showArticles(result);
      break;
    // Add more cases as needed
  }
}

// Show video (replaces image panel content)
function showVideo(result) {
  const imagePanel = document.querySelector('#searchStage .image-panel');
  const screenHeight = window.innerHeight;
  const maxVideoHeight = screenHeight * 0.7; // Video won't exceed 70% of screen

  imagePanel.innerHTML = `
    <div style="width:100%; height:${maxVideoHeight}px; background:#000;">
      <video controls style="width:100%; height:100%;">
        <source src="${result.videoUrl || '#'}" type="video/mp4">
        Video placeholder for: ${result.title}
      </video>
    </div>
    <div style="padding:10px; background:#1a1a1a; color:#fff;">
      <h3>${result.title} - Video Tour</h3>
      <p>Duration: 6:42 | Views: 1.2k</p>
    </div>
  `;
}

// AI generates floor plans when not found online
function generateAIPlans(result) {
  const panel = document.getElementById('searchImagePanel');
  panel.innerHTML = `
    <div style="padding:20px; text-align:center;">
      <div class="spin">⚙️</div> <!-- spinning icon -->
      <p>AI is analyzing ${result.title} and generating floor plans...</p>
      <p style="color:#666; font-size:12px;">This may take 10-15 seconds</p>
    </div>
  `;

  // Simulate AI generation (replace with actual AI call)
  setTimeout(() => {
    panel.innerHTML = `<img src="ai-generated-plan.jpg" alt="AI Generated Plan">`;
  }, 3000);
}


// AI generates floor plans when not found online
function generateAISections(result) {
  const panel = document.querySelector('#searchStage .image-panel');
  panel.innerHTML = `
    <div style="padding:20px; text-align:center;">
      <div class="spin">⚙️</div> <!-- spinning icon -->
      <p>AI is analyzing ${result.title} and generating sections...</p>
      <p style="color:#666; font-size:12px;">This may take 10-15 seconds</p>
    </div>
  `;

  // Simulate AI generation (replace with actual AI call)
  setTimeout(() => {
    panel.innerHTML = `<img src="ai-generated-plan.jpg" alt="AI Sections">`;
  }, 3000);
}


/* ------------ SEARCH-ONLY HELPERS ------------ */
function openSearchDetail_SEARCH(result, results, idx) {
  window.__searchActive = { results, idx };

  const grid = document.getElementById('searchGrid');
  grid.innerHTML = '';

  // One snap card that fills the panel
  const card = document.createElement('div');
  card.className = 'img-card';
  card.innerHTML = `
    <div style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;border-radius:14px;overflow:hidden;background:#111;">
      ${result.mediaType === 'image'
      ? `<img src="${result.previewImage || ''}" alt="${result.title}" style="width:100%;height:100%;object-fit:cover;opacity:.95">`
      : `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;">
             <img src="${result.previewImage || ''}" alt="${result.title} cover" style="max-width:82%;height:auto;border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.35)">
             <button class="gc-btn" onclick="openPdf_SEARCH('${result.pdfUrl || '#'}')">Open PDF</button>
           </div>`
    }
      <div style="position:absolute;left:12px;bottom:12px;font-size:12px;color:#bbb;">
        ${result.title}
      </div>
    </div>
  `;
  grid.appendChild(card);

  // Prev/Next
  document.getElementById('searchPrev').onclick = () => nav_SEARCH(-1);
  document.getElementById('searchNext').onclick = () => nav_SEARCH(1);

  // Left context buttons
  buildContextBar_SEARCH(result);

  // Right option bar
  buildOptionBar_SEARCH(result);
}

function nav_SEARCH(step) {
  const s = window.__searchActive; if (!s) return;
  let i = (s.idx + step + s.results.length) % s.results.length;
  openSearchDetail_SEARCH(s.results[i], s.results, i);
}

function openPdf_SEARCH(url) {
  if (!url || url === '#') return;
  window.open(url, '_blank', 'noopener');
}


/* ------- Rich info modal (Search-only) ------- */
function listBlock(items) {
  if (!items || !items.length) return "<em>No documents linked yet.</em>";
  return `<ul class="info-list">` + items.map(i => `<li><a href="${i.url}" target="_blank" rel="noopener">${i.label}</a></li>`).join("") + `</ul>`;
}
function row(label, val) {
  if (!val || (Array.isArray(val) && !val.length)) return "";
  const v = Array.isArray(val) ? val.join(", ") : val;
  return `<div class="info-row"><div class="info-label">${label}</div><div class="info-value">${v}</div></div>`;
}
function detailTemplate(section, r) {
  const m = r.meta || {};
  if (section === "Info") {
    return `
      ${row("Title", r.title)}
      ${row("Architect", m.architect)}
      ${row("Year", m.year)}
      ${row("Location", m.location)}
      ${row("Typology", m.typology)}
      ${row("Structural System", m.structural_system)}
      ${row("Materials", m.materials)}
      ${row("Key Ideas", (m.key_ideas || []).map(x => "• " + x).join("<br>"))}
      ${row("Authorship", m.authorship)}
      ${row("Date", m.date)}
      ${row("References", (m.references || []).join("<br>"))}
      ${row("Credits", m.credits)}
    `;
  }
  if (section === "Plans") return listBlock(m.plans);
  if (section === "Sections") return listBlock(m.sections);
  if (section === "Joints") return listBlock(m.joints);
  if (section === "Structure") return listBlock(m.structure);
  if (section === "Materials") return listBlock(m.materials_docs);
  if (section === "Videos") return listBlock(m.videos);
  if (section === "Articles") return listBlock(m.articles);
  if (section === "Similar") return `<em>Clustering by form/program/climate/material coming soon.</em>`;
  return "<em>Not available.</em>";
}

function showInfoModal_SEARCH(section, result) {
  let modal = document.querySelector('.info-modal.search-only');
  if (!modal) {
    modal = document.createElement('div');
    modal.className = 'info-modal search-only active';
    modal.innerHTML = `
      <div class="info-content">
        <div class="info-title" id="sInfoTitle"></div>
        <div class="info-details" id="sInfoBody"></div>
        <button class="info-close" onclick="this.closest('.info-modal').remove()">Close</button>
      </div>
    `;
    document.body.appendChild(modal);
  } else {
    modal.classList.add('active');
  }
  modal.querySelector('#sInfoTitle').textContent = `${section} — ${result.title || ""}`;
  modal.querySelector('#sInfoBody').innerHTML = detailTemplate(section, result);
}

/* ------- Booklet overlay (Search-only, print-ready) ------- */
function openBooklet_SEARCH(r) {
  if (!r) return;
  let overlay = document.getElementById('bookletOverlay_SEARCH');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'bookletOverlay_SEARCH';
    overlay.className = 'booklet-overlay';
    overlay.innerHTML = `
      <div class="booklet-page">
        <div class="booklet-topline">After the Campus — Verticalizing Basel</div>
        <div class="booklet-subline">Harvard Graduate School of Design<br/>HHF Option Studio — Fall 2024</div>
        <div class="booklet-title" id="bkTitle_SEARCH"></div>
        <div class="booklet-sub">RESEARCH BOOKLET</div>
        <div class="booklet-footer" id="bkFooter_SEARCH"></div>
      </div>
      <div class="booklet-controls">
        <button onclick="window.print()">Print</button>
        <button onclick="document.getElementById('bookletOverlay_SEARCH').remove()">Close</button>
      </div>
    `;
    document.body.appendChild(overlay);
  }
  const m = r.meta || {};
  overlay.querySelector('#bkTitle_SEARCH').textContent = (r.title || '').toUpperCase();
  overlay.querySelector('#bkFooter_SEARCH').textContent = `${m.authorship || ""} - ${m.date || ""}`;
}

/* Kick off with an example so you can see the layout */
document.addEventListener('DOMContentLoaded', () => {
  runSearch_SEARCH('torres');
});



/* ============ ACTIVE IMAGE + BARS ============ */
// Update this function to use AI-generated options
function setActiveSearchImage(i) {
  S_SEARCH.activeIndex = i;

  // Highlight the active card
  [...document.querySelectorAll('#searchGrid .img-card')].forEach((c, idx) => {
    c.classList.toggle('active', idx === i);
  });

  // Get the current search result
  const currentResult = S_SEARCH.results[i];
  if (!currentResult) return;

  // Use AI agent to analyze the image and get contextual options
  const analysis = searchImageAgent.analyzeSearchImage(currentResult);
  const contextualOptions = analysis.suggestedOptions;
  const mediaOptions = searchImageAgent.generateMediaOptions(currentResult);

  // Update LEFT sidebar with AI-generated contextual options
  const ctx = document.getElementById('searchContextBar');
  ctx.innerHTML = '';

  contextualOptions.forEach(option => {
    const btn = document.createElement('button');
    btn.className = 'context-option-icon';
    btn.setAttribute('data-tooltip', option.tooltip);
    btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
    btn.onclick = () => handleSearchContextAction(option.action, currentResult);
    ctx.appendChild(btn);
  });

  // Update RIGHT sidebar with media/content options
  const bar = document.getElementById('searchOptionBar');
  bar.innerHTML = '';

  mediaOptions.forEach(option => {
    const btn = document.createElement('button');
    btn.className = 'image-option-icon';
    btn.setAttribute('data-tooltip', option.tooltip);
    btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
    btn.onclick = () => handleSearchMediaAction(option.action, currentResult);
    bar.appendChild(btn);
  });

  // Re-initialize tooltips for the new buttons
  initTooltips();
}

// Handle clicks on left sidebar (contextual) options
function handleSearchContextAction(action, result) {
  switch (action) {
    case 'showDetails':
      showBuildingDetails(result);
      break;
    case 'viewPlans':
      showExistingPlans(result);
      break;
    case 'generatePlans':
      generateAIPlans(result);
      break;
    case 'viewSections':
      showExistingSections(result);
      break;
    case 'generateSections':
      generateAISections(result);
      break;
    // Add more cases as needed
    default:
      console.log('Action:', action, 'for', result.title);
  }
}

// Handle clicks on right sidebar (media) options
function handleSearchMediaAction(action, result) {
  switch (action) {
    case 'showVideos':
      showRelatedVideos(result);
      break;
    case 'showArticles':
      showRelatedArticles(result);
      break;
    case 'showStories':
      showBuildingStories(result);
      break;
    case 'showBuildingInfo':
      showDetailedInfo(result);
      break;
    // Add more cases as needed
    default:
      console.log('Media action:', action, 'for', result.title);
  }
}

// Example implementation of video display
function showRelatedVideos(result) {
  // Create a video placeholder in the image area
  const imagePanel = document.querySelector('#searchStage .image-panel');
  if (!imagePanel) return;

  // Calculate appropriate height that won't exceed screen
  const maxHeight = window.innerHeight * 0.7;

  imagePanel.innerHTML = `
    <div style="width:100%; height:${maxHeight}px; background:#000; display:flex; align-items:center; justify-content:center; color:#fff;">
      <div style="text-align:center;">
        <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <polygon points="5 3 19 12 5 21 5 3"/>
        </svg>
        <p style="margin-top:20px;">Video: ${result.title} Walkthrough</p>
        <p style="font-size:12px; color:#888;">Duration: 6:42</p>
      </div>
    </div>
  `;
}


/* ============ SNAP CONTROLS (mouse wheel + arrows) ============ */
function enableSearchSnapControls() {
  const scroller = document.getElementById('searchScroll');
  if (!scroller) return;

  scroller.addEventListener('wheel', (e) => {
    // one “tick” moves to next/prev full image (like generation)
    e.preventDefault();
    if (e.deltaY > 0) snapToCard(+1); else snapToCard(-1);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') snapToCard(+1);
    if (e.key === 'ArrowUp') snapToCard(-1);
  });

  function snapToCard(step) {
    const cards = [...document.querySelectorAll('#searchGrid .img-card')];
    if (!cards.length) return;
    let next = Math.max(0, Math.min(cards.length - 1, S_SEARCH.activeIndex + step));
    S_SEARCH.activeIndex = next;
    // scroll into view (snap)
    cards[next].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    setActiveSearchImage(next);
  }
}

/* ============ INFO MODAL (deep details) ============ */
function showSearchInfo(section) {
  const r = S_SEARCH.results[S_SEARCH.activeIndex] || {};
  const m = r.meta || {};
  let html = "";

  const list = arr => (!arr || !arr.length) ? "<em>No documents linked yet.</em>"
    : `<ul class="info-list">` + arr.map(i => `<li><a href="${i.url}" target="_blank" rel="noopener">${i.label}</a></li>`).join("") + `</ul>`;
  const row = (k, v) => !v || (Array.isArray(v) && !v.length) ? "" :
    `<div class="info-row"><div class="info-label">${k}</div><div class="info-value">${Array.isArray(v) ? v.join(", ") : v}</div></div>`;

  if (section === "Info") {
    html = [
      row("Title", r.title),
      row("Architect", m.architect),
      row("Year", m.year),
      row("Location", r.source),
      row("Typology", m.typology),
      row("Structural System", m.structural_system),
      row("Materials", m.materials),
      row("Key Ideas", (m.key_ideas || []).map(x => "• " + x).join("<br>")),
      row("Authorship", m.authorship),
      row("Date", m.date)
    ].join("");
  } else if (section === "Plans") html = list(m.plans);
  else if (section === "Sections") html = list(m.sections);
  else if (section === "Joints") html = list(m.joints);
  else if (section === "Structure") html = list(m.structure);
  else if (section === "Materials") html = list(m.materials_docs);
  else if (section === "Videos") html = list(m.videos);
  else if (section === "Articles") html = list(m.articles);
  else if (section === "Similar") html = "<em>Clustering by form/program/climate/material coming soon.</em>";

  let modal = document.querySelector('.info-modal.search-only');
  if (!modal) {
    modal = document.createElement('div');
    modal.className = 'info-modal search-only active';
    modal.innerHTML = `
      <div class="info-content">
        <div class="info-title" id="sTitle"></div>
        <div class="info-details" id="sBody"></div>
        <button class="info-close" onclick="this.closest('.info-modal').remove()">Close</button>
      </div>
    `;
    document.body.appendChild(modal);
  } else {
    modal.classList.add('active');
  }
  modal.querySelector('#sTitle').textContent = `${section} — ${r.title || ""}`;
  modal.querySelector('#sBody').innerHTML = html;
}

/* Demo: run once so you see it working */
document.addEventListener('DOMContentLoaded', () => {
  runSearch_SEARCH('torres del parque');
});

/* One card (single or slot) */
function renderCard_SEARCH(r, { slot = -1, idx = null } = {}) {
  const card = document.createElement('div');
  card.className = 'img-card compare-slot';
  card.innerHTML = `
    ${slot > -1 ? `
      <div class="slot-tools">
        <button onclick="openReplace_SEARCH(${slot})">Replace</button>
      </div>
      <div class="replace-drawer" id="drawer_${slot}">
        ${S_SEARCH.results.map((x, i) => `
          <div class="replace-item" onclick="assignReplace_SEARCH(${slot}, ${i})">
            <img class="replace-thumb" src="${x.src}">
            <div class="replace-title">${x.title}</div>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <div class="zoomTarget_SEARCH" style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;border-radius:14px;overflow:hidden;background:#0f0f0f;">
      <img src="${r.src}" alt="${r.title}" class="cmp-img" style="max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;">
      <div style="position:absolute;left:12px;bottom:12px;font-size:12px;color:#bbb;">${r.title}</div>
    </div>
  `;
  // active outline in single mode
  //if (S_SEARCH.view==='single') card.classList.add('active-card-outline');

  // Click behavior: in single mode, clicking toggles outline; in compare, clicking selects slot tool
  if (S_SEARCH.view === 'compare') {
    card.addEventListener('click', () => openReplace_SEARCH(slot));
  } else {
    card.addEventListener('click', () => {/* reserve for future */ });
  }
  return card;
}

/* Replace drawer */
function openReplace_SEARCH(slot) {
  document.querySelectorAll('.replace-drawer').forEach(d => d.classList.remove('active'));
  const d = document.getElementById(`drawer_${slot}`);
  if (d) d.classList.add('active');
}
function assignReplace_SEARCH(slot, resultIndex) {
  // replace the item in the current 4-pack (at slot) with chosen resultIndex
  // We do this by updating quadStart so that the slot maps to resultIndex.
  // Desired index = resultIndex = (quadStart + slot) -> solve quadStart = resultIndex - slot
  S_SEARCH.quadStart = ((resultIndex - slot) % S_SEARCH.results.length + S_SEARCH.results.length) % S_SEARCH.results.length;
  renderPanel_SEARCH();
}
// Close replace drawer when clicking outside
document.addEventListener('click', (e) => {
  if (!e.target.closest('.replace-drawer') && !e.target.closest('.slot-tools button')) {
    document.querySelectorAll('.replace-drawer.active').forEach(d => {
      d.classList.remove('active');
    });
  }
});
function stepSize() { return S_SEARCH.view === 'single' ? 1 : (S_SEARCH.view === 'double' ? 2 : 4); }

function wireControls_SEARCH() {
  // PLUS
  document.getElementById('zoomIn_SEARCH').onclick = () => {
    if (S_SEARCH.view === 'single') {        // 1 -> 2
      S_SEARCH.view = 'double';
      S_SEARCH.zoom = 1;
    } else if (S_SEARCH.view === 'double') { // 2 -> 4
      S_SEARCH.view = 'quad';
      S_SEARCH.zoom = 0.95;
    } else {                         // already 4: make images a bit smaller (optional)
      S_SEARCH.zoom = Math.max(0.5, S_SEARCH.zoom - 0.1);
      updateZoom_SEARCH();
      return;
    }
    renderPanel_SEARCH(); renderBars_SEARCH();
  };

  // MINUS
  document.getElementById('zoomOut_SEARCH').onclick = () => {
    if (S_SEARCH.view === 'quad') {          // 4 -> 2
      S_SEARCH.view = 'double';
      S_SEARCH.zoom = 1;
    } else if (S_SEARCH.view === 'double') { // 2 -> 1
      S_SEARCH.view = 'single';
      S_SEARCH.zoom = 1;
    } else {                         // in single: zoom in a bit (optional)
      S_SEARCH.zoom = Math.min(3, S_SEARCH.zoom + 0.1);
      updateZoom_SEARCH();
      return;
    }
    renderPanel_SEARCH(); renderBars_SEARCH();
  };

  // wheel/keys -> snap by 1, 2, or 4
  const scroller = document.getElementById('scroller_SEARCH');
  scroller.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.deltaY > 0) next_SEARCH(); else prev_SEARCH();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') next_SEARCH();
    if (e.key === 'ArrowUp') prev_SEARCH();
  });
}


function updateZoom_SEARCH() {
  document.querySelectorAll('#grid_SEARCH .zoomTarget_SEARCH img')
    .forEach(img => img.style.transform = `scale(${S_SEARCH.zoom})`);
}

/* Snap between images (single) or groups of 4 (compare) */
function next_SEARCH() {
  if (S_SEARCH.view === 'single') {
    S_SEARCH.index = (S_SEARCH.index + 1) % S_SEARCH.results.length;
  } else {
    S_SEARCH.groupStart = (S_SEARCH.groupStart + stepSize()) % S_SEARCH.results.length;
  }
  renderPanel_SEARCH(); renderBars_SEARCH();
}
function prev_SEARCH() {
  if (S_SEARCH.view === 'single') {
    S_SEARCH.index = (S_SEARCH.index - 1 + S_SEARCH.results.length) % S_SEARCH.results.length;
  } else {
    S_SEARCH.groupStart = (S_SEARCH.groupStart - stepSize() + S_SEARCH.results.length) % S_SEARCH.results.length;
  }
  renderPanel_SEARCH(); renderBars_SEARCH();
}

/* Left + Right bars (image-specific + actions) */
function renderBars_SEARCH() {
  const left = document.getElementById('leftBar_SEARCH');
  const right = document.getElementById('rightBar_SEARCH');
  left.innerHTML = ''; right.innerHTML = '';

  opts.forEach(([label, fn]) => {
    const btn = document.createElement('button');
    btn.className = 'image-option-icon'; btn.setAttribute('data-tooltip', label);
    btn.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>`;
    btn.onclick = fn;
    right.appendChild(btn);
  });
}

function activeResult_SEARCH() {
  if (S_SEARCH.view === 'single') return S_SEARCH.results[S_SEARCH.index];
  // in compare, use top-left slot as "active" for info/actions by default
  return S_SEARCH.results[S_SEARCH.quadStart];
}

function openSource_SEARCH() {
  const r = activeResult_SEARCH();
  // If you have per-result PDFs/links, open here
  // window.open(r.meta?.pdfUrl, '_blank', 'noopener');
}

function editInEgyir_SEARCH() {
  const r = activeResult_SEARCH();
  // e.g. window.location.href = `/egyir-canvas-update.html?id=${encodeURIComponent(r.id)}`
  console.log('Edit in Egyir (search compare):', r?.id);
}

// Clean search initialization with AI
function initializeSearchWithAI(query) {
  // Get mock search results (replace with real API)
  const searchResults = mockSearchResults.map((result, i) => ({
    ...result,
    id: `search-${i}`,
    imageUrl: `#placeholder-${i}`
  }));

  // Display search results in grid
  const grid = document.getElementById('grid_SEARCH');
  if (!grid) {
    console.error('Search grid not found');
    return;
  }

  grid.innerHTML = '';
  grid.className = 'single'; // Start with single view

  searchResults.forEach((result, index) => {
    const card = document.createElement('div');
    card.className = 'img-card';
    card.innerHTML = `
      <div class="pad">
        <div style="width:100%;height:100%;background:#2a2a2a;display:flex;align-items:center;justify-content:center;color:#666;font-size:14px;border-radius:10px;">
          ${result.image ? '🏛️' : '📄'}<br>${result.title}
        </div>
      </div>
      <div class="img-cap">${result.source}</div>
    `;

    // When clicked, update sidebars
    card.addEventListener('click', () => {
      updateSearchSidebarsWithAI(result, index);
      // Highlight active card
      document.querySelectorAll('#grid_SEARCH .img-card').forEach((c, i) => {
        c.style.border = i === index ? '2px solid #4a4af0' : 'none';
      });
    });

    grid.appendChild(card);
  });

  // Initialize sidebars for first result
  if (searchResults.length > 0) {
    updateSearchSidebarsWithAI(searchResults[0], 0);
  }
}

// Update sidebars with AI-generated options
function updateSearchSidebarsWithAI(searchResult, index) {
  // Get AI analysis
  const analysis = searchImageAgent.analyzeSearchImage(searchResult);

  // Update LEFT sidebar (contextual options)
  const leftBar = document.getElementById('searchContextBar');
  if (leftBar) {
    leftBar.innerHTML = '';
    leftBar.style.display = 'flex'; // Ensure it's visible

    analysis.suggestedOptions.forEach(option => {
      const btn = document.createElement('button');
      btn.className = 'context-option-icon';
      btn.setAttribute('data-tooltip', option.tooltip);
      btn.setAttribute('aria-label', option.tooltip);
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${option.icon}</svg>`;
      btn.onclick = () => {
        console.log('Context action:', option.action, searchResult);
        showSearchContextInfo(option.action, searchResult);
      };
      leftBar.appendChild(btn);
    });
  }

  // Update RIGHT sidebar (media options)
  const rightBar = document.getElementById('searchMediaBar');
  if (rightBar) {
    rightBar.innerHTML = '';
    rightBar.style.display = 'flex'; // Ensure it's visible

    const mediaOptions = searchImageAgent.generateMediaOptions(searchResult);
    mediaOptions.forEach(option => {
      const btn = document.createElement('button');
      btn.className = 'image-option-icon';
      btn.setAttribute('data-tooltip', option.tooltip);
      btn.setAttribute('aria-label', option.tooltip);
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${option.icon}</svg>`;
      btn.onclick = () => {
        console.log('Media action:', option.action, searchResult);
        showSearchMediaInfo(option.action, searchResult);
      };
      rightBar.appendChild(btn);
    });
  }

  // Re-initialize tooltips
  initTooltips();
}

// Handle context actions
function showSearchContextInfo(action, result) {
  alert(`Context Action: ${action}\nFor: ${result.title}\n\nThis would show relevant ${action} information.`);
}

// Handle media actions
function showSearchMediaInfo(action, result) {
  alert(`Media Action: ${action}\nFor: ${result.title}\n\nThis would show ${action} content.`);
}

/* ============ ENTRY POINT ============ */
function runSearch_SEARCH(query) {
  const q = (query || "").trim();
  if (!q) return;

  // 1) history
  S_SEARCH.history.unshift(q);
  renderSearchHistory();

  // 2) fetch results (replace with your real call)
  S_SEARCH.results = demoResults(q);
  S_SEARCH.activeIndex = 0;
  S_SEARCH.zoom = 1;

  // 3) render cards (one per result, same as generation placeholder)
  const grid = document.getElementById('searchGrid');
  grid.innerHTML = '';
  S_SEARCH.results.forEach((r, i) => {
    const card = document.createElement('div');
    card.className = 'img-card';
    card.dataset.index = i;
    card.innerHTML = `
      <div class="search-zoom-target" style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;border-radius:14px;overflow:hidden;background:#0f0f0f;">
        <img src="${r.thumb}" alt="${r.title}" style="width:100%;height:100%;object-fit:contain;opacity:.95;">
        <div style="position:absolute;left:12px;bottom:12px;font-size:12px;color:#bbb;">
          ${r.title} ${r.source ? "· " + r.source : ""} ${r.type ? "· " + r.type : ""}
        </div>
      </div>
    `;
    // select-on-click (so left/right bars update per image)
    card.addEventListener('click', () => setActiveSearchImage(i));
    grid.appendChild(card);
  });

  // 4) hook zoom buttons
  document.getElementById('zoomIn_SEARCH').onclick = () => setSearchZoom(S_SEARCH.zoom + 0.1);
  document.getElementById('zoomOut_SEARCH').onclick = () => setSearchZoom(Math.max(0.4, S_SEARCH.zoom - 0.1));

  // 5) initialize bars for the first image
  setActiveSearchImage(0);

  // 6) ensure snap behavior mirrors generation (keyboard + wheel)
  enableSearchSnapControls();
}

/* ============ HISTORY ============ */
function renderSearchHistory() {
  const list = document.getElementById('searchHistoryList');
  if (!list) return;
  list.innerHTML = S_SEARCH.history.map((q, i) => `<button class="history-item" onclick="runSearch_SEARCH('${q.replace(/'/g, "\\'")}')">${q}</button>`).join('');
}
function clearSearchHistory_SEARCH() {
  S_SEARCH.history = [];
  renderSearchHistory();
}




/* “Edit in Egyir” handoff (stub: wire to your route) */
function editInEgyir(result) {
  // e.g. window.location.href = `/egyir-canvas-update.html?id=${encodeURIComponent(result.id)}`
  console.log('Edit in Egyir:', result.id);
}

/* ============ ZOOM (same UX as generation) ============ */
function setSearchZoom(val) {
  S_SEARCH.zoom = val;
  document.querySelectorAll('#searchGrid .search-zoom-target img').forEach(img => {
    img.style.transform = `scale(${S_SEARCH.zoom})`;
  });
}







/* Demo result generator — replace with your actual search */
function getDemoResults(query) {
  // produce 20 mock items from your covers
  const base = [
    { title: "Greenhouse on a cliff — Modern glass structure", src: "/assets/greenhouse-1.jpg" },
    { title: "Generated image 2 — greenhouse variant", src: "/assets/greenhouse-2.jpg" },
    { title: "Generated image 3 — greenhouse variant", src: "/assets/greenhouse-3.jpg" },
    { title: "Generated image 4 — greenhouse variant", src: "/assets/greenhouse-4.jpg" },
  ];
  const many = [];
  for (let i = 0; i < 24; i++) {
    const b = base[i % base.length];
    many.push({ id: `r${i}`, title: `${b.title} #${i + 1}`, src: b.src });
  }
  return many;
}


/* History UI */
function renderHistory_SEARCH() {
  const host = document.getElementById('searchHistoryList_SEARCH');
  if (!host) return;
  host.innerHTML = S_SEARCH.history.map(h => `<button class="history-item" onclick="runSearch_SEARCH('${h.replace(/'/g, "\\'")}')">${h}</button>`).join('');
}
function clearSearchHistory_SEARCH() { S_SEARCH.history = []; renderHistory_SEARCH(); }









function openInfo_SEARCH(section) {
  const r = activeResult_SEARCH();
  let html = `<div style="font-size:13px;color:#ddd;line-height:1.5">No data.</div>`;
  // Plug your real metadata here; below is a minimal placeholder
  html = `<div class="info-row"><div class="info-label">${section}</div><div class="info-value">${r?.title || ''}</div></div>`;

  let modal = document.querySelector('.info-modal.search-compare');
  if (!modal) {
    modal = document.createElement('div');
    modal.className = 'info-modal search-compare active';
    modal.innerHTML = `
      <div class="info-content">
        <div class="info-title" id="cmpTitle"></div>
        <div class="info-details" id="cmpBody"></div>
        <button class="info-close" onclick="this.closest('.info-modal').remove()">Close</button>
      </div>
    `;
    document.body.appendChild(modal);
  } else modal.classList.add('active');

  modal.querySelector('#cmpTitle').textContent = `${section} — ${r?.title || ""}`;
  modal.querySelector('#cmpBody').innerHTML = html;
}

/* Demo boot */
document.addEventListener('DOMContentLoaded', () => {
  // seed some demo images so you see the layout immediately
  runSearch_SEARCH('greenhouse on a cliff');
});




function activeForInfo() {
  // use the first visible when in groups
  return S_SEARCH.view === 'single' ? S_SEARCH.results[S_SEARCH.index] : S_SEARCH.results[S_SEARCH.groupStart];
}




