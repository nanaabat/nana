let tooltip = null;

export function initTooltips() {
  if (!tooltip) {
    tooltip = document.createElement('div');
    tooltip.classList.add('tooltip-box');
    document.body.appendChild(tooltip);
  }
  
  document.querySelectorAll('[data-tooltip]').forEach(el => {
    el.removeEventListener('mouseenter', showTooltip);
    el.removeEventListener('mouseleave', hideTooltip);
    
    el.addEventListener('mouseenter', showTooltip);
    el.addEventListener('mouseleave', hideTooltip);
  });
}

function showTooltip(e) {
  if (!tooltip) return;
  
  const text = e.currentTarget.dataset.tooltip;
  tooltip.textContent = text;
  const rect = e.currentTarget.getBoundingClientRect();
  
  const isLeftSide = e.currentTarget.classList.contains('context-option-icon') || 
                     e.currentTarget.classList.contains('add-context-option');
  
  if(isLeftSide) {
    tooltip.style.left = (rect.right + 8) + 'px';
  } else {
    tooltip.style.left = Math.max(6, rect.left - 180) + 'px';
  }
  
  tooltip.style.top = rect.top + rect.height/2 - 15 + 'px';
  tooltip.classList.add('active');
}

function hideTooltip() {
  if (tooltip) {
    tooltip.classList.remove('active');
  }
}

// Make globally accessible
window.initTooltips = initTooltips;