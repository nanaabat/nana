// egyir Editor - Visual editing functionality

function openEgyir() {
  const modal = document.createElement('div');
  modal.className = 'egyir-modal active';
  modal.innerHTML = `
    <div class="egyir-container">
      <div class="egyir-header">
        <div class="egyir-title">egyir Editor</div>
        <div class="egyir-tools">
          <button class="egyir-tool active" data-tool="select" title="Select">
            <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/>
            </svg>
          </button>
          <button class="egyir-tool" data-tool="rect" title="Rectangle">
            <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="2"/>
            </svg>
          </button>
          <button class="egyir-tool" data-tool="circle" title="Circle">
            <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10"/>
            </svg>
          </button>
          <button class="egyir-tool" data-tool="text" title="Text">
            <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path d="M3 7V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2M9 21h6M12 3v18"/>
            </svg>
          </button>
          <button class="egyir-tool" data-tool="line" title="Line">
            <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
          </button>
        </div>
        <button class="egyir-close" onclick="this.closest('.egyir-modal').remove()">×</button>
      </div>
      <div class="egyir-canvas" id="egyirCanvas">
        <div class="egyir-grid" id="egyirGrid">
          <div class="egyir-element" style="left:100px;top:100px;width:200px;height:150px;">
            <div style="color:#999;">Image Block</div>
          </div>
          <div class="egyir-element" style="left:400px;top:100px;width:300px;height:100px;">
            <div style="color:#999;">Text Element</div>
          </div>
          <div class="egyir-element" style="left:100px;top:300px;width:150px;height:150px;">
            <div style="color:#999;">Component</div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  // Make elements draggable
  const elements = modal.querySelectorAll('.egyir-element');
  elements.forEach(el => makeDraggable(el));

  // Tool selection
  modal.querySelectorAll('.egyir-tool').forEach(tool => {
    tool.addEventListener('click', () => {
      modal.querySelectorAll('.egyir-tool').forEach(t => t.classList.remove('active'));
      tool.classList.add('active');
    });
  });
}

function makeDraggable(element) {
  let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
  element.onmousedown = dragMouseDown;

  function dragMouseDown(e) {
    e = e || window.event;
    e.preventDefault();
    pos3 = e.clientX;
    pos4 = e.clientY;
    document.onmouseup = closeDragElement;
    document.onmousemove = elementDrag;
    element.classList.add('selected');
  }

  function elementDrag(e) {
    e = e || window.event;
    e.preventDefault();
    pos1 = pos3 - e.clientX;
    pos2 = pos4 - e.clientY;
    pos3 = e.clientX;
    pos4 = e.clientY;
    element.style.top = (element.offsetTop - pos2) + "px";
    element.style.left = (element.offsetLeft - pos1) + "px";
  }

  function closeDragElement() {
    document.onmouseup = null;
    document.onmousemove = null;
    element.classList.remove('selected');
  }
}

// Initialize egyir button listener
document.addEventListener('DOMContentLoaded', () => {
  const optEdit = document.getElementById('optEdit');
  optEdit?.addEventListener('click', () => {
    openEgyir();
  });
});