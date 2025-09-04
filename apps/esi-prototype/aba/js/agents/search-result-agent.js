// Launch search layout with AI analysis
function launchSearch(query) {
  if (!query) return;

  // Switch to search layout
  appRoot.classList.remove('layout--design');
  appRoot.classList.add('layout--search');
  document.getElementById('searchStage').style.display = 'flex';

  // Get search results (mock data for now - replace with real API)
  const searchResults = getSearchResults(query);

  // Display search results in grid
  const grid = document.getElementById('searchImageGrid');
  grid.innerHTML = '';

  searchResults.forEach((result, index) => {
    const card = document.createElement('div');
    card.className = 'img-card';
    card.innerHTML = `
      <img src="${result.imageUrl}" alt="${result.title}" style="width:100%;height:100%;object-fit:cover;">
      <div style="position:absolute;bottom:10px;left:10px;color:#fff;background:rgba(0,0,0,0.7);padding:5px;border-radius:5px;">
        ${result.title}
      </div>
    `;

    // When image is clicked, update sidebars with AI analysis
    card.addEventListener('click', () => {
      updateSearchSidebars(result);
    });

    grid.appendChild(card);
  });

  // Analyze and show options for first image
  if (searchResults.length > 0) {
    updateSearchSidebars(searchResults[0]);
  }
}