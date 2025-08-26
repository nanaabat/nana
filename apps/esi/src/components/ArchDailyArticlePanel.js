/**
 * ArchDaily Article Panel Component
 * Displays generated design articles in ArchDaily editorial style
 */

class ArchDailyArticlePanel {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.article = null;
    this.isLoading = false;
    this.isVisible = false;
    
    this.initializePanel();
    this.bindEvents();
  }

  initializePanel() {
    this.container.innerHTML = `
      <div class="archdaily-panel" id="archDailyPanel">
        <div class="article-header">
          <div class="article-controls">
            <button class="article-toggle-btn" id="articleToggleBtn" title="Toggle Article">
              <svg viewBox="0 0 24 24" width="18" height="18">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14,2 14,8 20,8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
                <line x1="10" y1="9" x2="8" y2="9"/>
              </svg>
              Article
            </button>
            <button class="article-close-btn" id="articleCloseBtn" title="Close Article">
              <svg viewBox="0 0 24 24" width="16" height="16">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>
        
        <div class="article-content" id="articleContent">
          <div class="article-placeholder">
            <div class="placeholder-icon">📄</div>
            <h3>Design Article</h3>
            <p>Generate a search to see an ArchDaily-style design article with comprehensive analysis, material insights, and professional commentary.</p>
          </div>
        </div>
        
        <div class="article-loading" id="articleLoading">
          <div class="loading-spinner"></div>
          <p>Generating design article...</p>
        </div>
      </div>
    `;
  }

  bindEvents() {
    const toggleBtn = document.getElementById('articleToggleBtn');
    const closeBtn = document.getElementById('articleCloseBtn');
    
    toggleBtn?.addEventListener('click', () => this.toggle());
    closeBtn?.addEventListener('click', () => this.hide());
  }

  show() {
    this.isVisible = true;
    this.container.classList.add('article-panel-visible');
    document.getElementById('appRoot').classList.add('three-panel-layout');
  }

  hide() {
    this.isVisible = false;
    this.container.classList.remove('article-panel-visible');
    document.getElementById('appRoot').classList.remove('three-panel-layout');
  }

  toggle() {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  showLoading() {
    this.isLoading = true;
    document.getElementById('articleContent').style.display = 'none';
    document.getElementById('articleLoading').style.display = 'flex';
  }

  hideLoading() {
    this.isLoading = false;
    document.getElementById('articleLoading').style.display = 'none';
    document.getElementById('articleContent').style.display = 'block';
  }

  async generateArticle(query, context = '', images = []) {
    this.showLoading();
    this.show();

    try {
      const response = await fetch('http://localhost:8001/api/generate-article', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          context,
          images,
          user_preferences: {}
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const articleData = await response.json();
      this.renderArticle(articleData);
      
    } catch (error) {
      console.error('Article generation failed:', error);
      this.renderError(error.message);
    } finally {
      this.hideLoading();
    }
  }

  renderArticle(article) {
    this.article = article;
    const contentContainer = document.getElementById('articleContent');
    
    contentContainer.innerHTML = `
      <article class="archdaily-article">
        ${this.renderArticleHeader(article)}
        ${this.renderArticleIntroduction(article)}
        ${this.renderMainContent(article)}
        ${this.renderDesignAnalysis(article)}
        ${this.renderTechnicalDetails(article)}
        ${this.renderProjectInformation(article)}
        ${this.renderSources(article)}
        ${this.renderReadingStats(article)}
      </article>
    `;

    // Add smooth scroll behavior
    contentContainer.scrollTop = 0;
  }

  renderArticleHeader(article) {
    const metadata = article.metadata || {};
    const header = article.header || {};
    
    return `
      <header class="article-header-content">
        <div class="article-category">${metadata.category || 'Architecture'}</div>
        <h1 class="article-title">${header.headline || metadata.title || 'Design Analysis'}</h1>
        ${header.subheading ? `<h2 class="article-subtitle">${header.subheading}</h2>` : ''}
        <div class="article-meta">
          <span class="article-author">${metadata.author || 'Aba Esi Design Team'}</span>
          <span class="article-date">${metadata.publication_date || new Date().toLocaleDateString()}</span>
          ${metadata.location ? `<span class="article-location">${metadata.location}</span>` : ''}
        </div>
        ${metadata.tags && metadata.tags.length > 0 ? `
          <div class="article-tags">
            ${metadata.tags.map(tag => `<span class="article-tag">${tag}</span>`).join('')}
          </div>
        ` : ''}
      </header>
    `;
  }

  renderArticleIntroduction(article) {
    const intro = article.introduction;
    
    if (!intro || !intro.text) {
      return '';
    }
    
    return `
      <section class="article-introduction">
        <p class="intro-text">${intro.text}</p>
        <div class="intro-meta">
          <span class="word-count">${intro.word_count || 0} words</span>
        </div>
      </section>
    `;
  }

  renderMainContent(article) {
    const content = article.main_content;
    
    if (!content || !content.sections) {
      return '';
    }
    
    return `
      <main class="article-main">
        ${content.sections.map(section => `
          <section class="content-section">
            ${section.heading ? `<h3 class="section-heading">${section.heading}</h3>` : ''}
            <div class="section-content">${this.formatContent(section.content)}</div>
          </section>
        `).join('')}
      </main>
    `;
  }

  renderDesignAnalysis(article) {
    const analysis = article.design_analysis;
    
    if (!analysis) {
      return '';
    }
    
    return `
      <section class="design-analysis">
        <h3 class="analysis-title">${analysis.title || 'Design Analysis'}</h3>
        
        ${analysis.analysis?.design_principles?.length > 0 ? `
          <div class="analysis-subsection">
            <h4>Design Principles</h4>
            <ul class="principles-list">
              ${analysis.analysis.design_principles.map(principle => `
                <li>${principle}</li>
              `).join('')}
            </ul>
          </div>
        ` : ''}
        
        ${analysis.analysis?.spatial_concepts?.length > 0 ? `
          <div class="analysis-subsection">
            <h4>Spatial Concepts</h4>
            <ul class="concepts-list">
              ${analysis.analysis.spatial_concepts.map(concept => `
                <li>${concept}</li>
              `).join('')}
            </ul>
          </div>
        ` : ''}
        
        ${analysis.analysis?.material_strategy ? `
          <div class="analysis-subsection">
            <h4>Material Strategy</h4>
            <p>${analysis.analysis.material_strategy}</p>
          </div>
        ` : ''}
        
        ${analysis.analysis?.innovation_highlights?.length > 0 ? `
          <div class="analysis-subsection">
            <h4>Innovation Highlights</h4>
            <ul class="innovations-list">
              ${analysis.analysis.innovation_highlights.map(innovation => `
                <li>${innovation}</li>
              `).join('')}
            </ul>
          </div>
        ` : ''}
        
        ${analysis.key_insights?.length > 0 ? `
          <div class="key-insights">
            <h4>Key Insights</h4>
            <div class="insights-grid">
              ${analysis.key_insights.map(insight => `
                <div class="insight-card">${insight}</div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </section>
    `;
  }

  renderTechnicalDetails(article) {
    const technical = article.technical_details;
    
    if (!technical) {
      return '';
    }
    
    return `
      <section class="technical-details">
        <h3 class="technical-title">Technical Details</h3>
        <div class="technical-grid">
          ${technical.construction_method ? `
            <div class="technical-item">
              <h4>Construction Method</h4>
              <p>${technical.construction_method}</p>
            </div>
          ` : ''}
          
          ${technical.structural_system ? `
            <div class="technical-item">
              <h4>Structural System</h4>
              <p>${technical.structural_system}</p>
            </div>
          ` : ''}
          
          ${technical.sustainability_features ? `
            <div class="technical-item">
              <h4>Sustainability Features</h4>
              <p>${technical.sustainability_features}</p>
            </div>
          ` : ''}
        </div>
      </section>
    `;
  }

  renderProjectInformation(article) {
    const project = article.project_information;
    
    if (!project) {
      return '';
    }
    
    return `
      <section class="project-information">
        <h3 class="project-title">Project Information</h3>
        <div class="project-details">
          ${project.project_type ? `
            <div class="detail-item">
              <span class="detail-label">Type:</span>
              <span class="detail-value">${project.project_type}</span>
            </div>
          ` : ''}
          
          ${project.scale ? `
            <div class="detail-item">
              <span class="detail-label">Scale:</span>
              <span class="detail-value">${project.scale}</span>
            </div>
          ` : ''}
          
          ${project.program ? `
            <div class="detail-item">
              <span class="detail-label">Program:</span>
              <span class="detail-value">${project.program}</span>
            </div>
          ` : ''}
        </div>
      </section>
    `;
  }

  renderSources(article) {
    const sources = article.sources_and_credits;
    
    if (!sources || !sources.sources || sources.sources.length === 0) {
      return '';
    }
    
    return `
      <section class="article-sources">
        <h3 class="sources-title">Sources & References</h3>
        <div class="sources-list">
          ${sources.sources.map(source => `
            <div class="source-item">
              ${source.url ? `
                <a href="${source.url}" target="_blank" rel="noopener noreferrer" class="source-link">
                  ${source.title || source.url}
                </a>
              ` : `<span class="source-title">${source.title}</span>`}
              ${source.publisher ? `<span class="source-publisher">${source.publisher}</span>` : ''}
            </div>
          `).join('')}
        </div>
        <div class="credibility-score">
          Source credibility: <span class="credibility-level">${sources.credibility_score || 'Unknown'}</span>
        </div>
      </section>
    `;
  }

  renderReadingStats(article) {
    const stats = article.reading_stats;
    
    if (!stats) {
      return '';
    }
    
    return `
      <footer class="article-footer">
        <div class="reading-stats">
          <div class="stat-item">
            <span class="stat-value">${stats.word_count || 0}</span>
            <span class="stat-label">words</span>
          </div>
          <div class="stat-item">
            <span class="stat-value">${stats.reading_time_minutes || 1}</span>
            <span class="stat-label">min read</span>
          </div>
          <div class="stat-item">
            <span class="stat-value">${stats.complexity_level || 'Accessible'}</span>
            <span class="stat-label">level</span>
          </div>
        </div>
      </footer>
    `;
  }

  renderError(errorMessage) {
    const contentContainer = document.getElementById('articleContent');
    
    contentContainer.innerHTML = `
      <div class="article-error">
        <div class="error-icon">⚠️</div>
        <h3>Generation Failed</h3>
        <p>Unable to generate the design article: ${errorMessage}</p>
        <button class="retry-btn" onclick="window.articlePanel?.hide()">Close</button>
      </div>
    `;
  }

  formatContent(content) {
    if (!content) return '';
    
    // Convert line breaks to paragraphs
    const paragraphs = content.split('\n\n').filter(p => p.trim());
    
    return paragraphs.map(paragraph => `<p>${paragraph.trim()}</p>`).join('');
  }

  // API integration methods
  async streamArticleGeneration(query, context = '') {
    // This would integrate with the streaming API when implemented
    console.log('Streaming article generation not yet implemented');
  }

  updateArticleFromStream(token) {
    // Handle streaming tokens for real-time article generation
    console.log('Stream update:', token);
  }
}

// Export for use in main application
window.ArchDailyArticlePanel = ArchDailyArticlePanel;
