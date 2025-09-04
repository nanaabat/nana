// Window resize handlers
window.addEventListener('resize', () => {
  if (appRoot.classList.contains('layout--design')) {
    const isPortrait = window.innerHeight > window.innerWidth;
    if (isPortrait && columns === 1) {
      fillGrid();
    }
  }
});

window.addEventListener('orientationchange', () => {
  setTimeout(() => {
    layoutAgent.setVH();
    if (appRoot.classList.contains('layout--design')) {
      fillGrid();
    }
  }, 100);
});

// Make functions globally accessible
window.hideContextInfo = hideContextInfo;
window.clearHistory = clearHistory;
window.toggleHistory = toggleHistory;

// Initialize on page load
window.addEventListener('load', () => {
  autoResizeTextarea();
  initTooltips();
  loadHistoryFromStorage();
  clearExpiredHistory();
  // Check layout after everything loads
  if (window.layoutAgent) {
    window.layoutAgent.checkLayout();
  }
});