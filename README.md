# Nana Design System

A comprehensive design platform integrating ESI search capabilities with ArchDaily-style commentary and EFace design tools.

## Project Structure

```
nana/
├── packages/
│   ├── esi-backend/          # Python FastAPI backend for design search
│   ├── shared/               # Shared TypeScript types and utilities  
│   ├── ui/                   # Shared UI components
│   └── utils/                # Utility functions
├── apps/
│   └── esi/                  # Enhanced ESI frontend with ArchDaily integration
└── docs/                     # Documentation
```

## Getting Started

### Prerequisites

- Node.js 18+ 
- Python 3.11+
- pnpm 9+

### Installation

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Set up the backend:**
   ```bash
   cd packages/esi-backend
   python -m venv .venv
   source .venv/bin/activate  # On Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   ```

3. **Configure environment variables:**
   ```bash
   cp packages/esi-backend/env.example packages/esi-backend/.env
   # Edit .env with your Perplexity API key
   ```

### Development

1. **Start the development servers:**
   ```bash
   # Start all services
   pnpm dev
   ```

   This will start:
   - ESI Frontend: `http://localhost:5173`
   - ESI Backend: `http://localhost:8001`

2. **Individual service commands:**
   ```bash
   # Frontend only
   cd apps/esi && pnpm dev
   
   # Backend only  
   cd packages/esi-backend && pnpm dev
   ```

## Features

### 🏗️ ESI Design Search
- **Enhanced Search**: Semantic search for architectural and design content
- **ArchDaily-Style Articles**: Professional design commentary and analysis
- **Material Research**: Comprehensive material analysis and sourcing
- **Image Analysis**: AI-powered architectural project identification

### 📄 ArchDaily Integration
- **Editorial Format**: 600-800 word articles with structured analysis
- **Design Commentary**: Professional insights on concepts, materials, and techniques
- **Technical Details**: Construction methods, systems, and specifications  
- **Project Information**: Comprehensive project metadata and context

### 🎨 Enhanced UI
- **Three-Panel Layout**: Search + Images + Article commentary
- **Responsive Design**: Optimized for all screen sizes and orientations
- **Real-time Generation**: Streaming content generation for immediate feedback
- **Context-Aware**: Dynamic content based on selected design context

## API Reference

### Backend Endpoints

#### Design Search
```http
POST /api/design-search
Content-Type: application/json

{
  "query": "greenhouse on a cliff",
  "context": "sustainability", 
  "enable_archdaily_format": true
}
```

#### Article Generation
```http
POST /api/generate-article
Content-Type: application/json

{
  "query": "modern sustainable architecture",
  "context": "materials",
  "images": ["https://example.com/image.jpg"]
}
```

#### Material Analysis
```http
POST /api/analyze-materials
Content-Type: application/json

{
  "materials": ["steel", "glass", "concrete"],
  "project_context": "high-rise building"
}
```

#### Image Analysis
```http
POST /api/analyze-image
Content-Type: application/json

{
  "image_url": "https://example.com/building.jpg"
}
```

### Response Formats

All responses follow the ArchDaily editorial structure:

- **Article Metadata**: Publication info, tags, categorization
- **Introduction**: 100-word summary in engaging style  
- **Main Content**: Structured sections with professional analysis
- **Design Analysis**: Principles, concepts, material strategy
- **Technical Details**: Construction methods and specifications
- **Sources**: Credible references with reliability scoring

## Architecture

### Backend (Python FastAPI)
- **Perplexity Integration**: AI-powered content generation
- **ArchDaily Formatter**: Editorial-style content structuring
- **Material Research**: Supplier and specification database
- **Image Analysis**: Computer vision for architectural recognition

### Frontend (Enhanced HTML/CSS/JS)
- **Article Panel**: ArchDaily-style content display
- **Three-Panel Layout**: Integrated search, images, and articles
- **Responsive Design**: Mobile-first with desktop enhancements
- **Real-time Updates**: WebSocket-based streaming content

### Shared Types (TypeScript)
- **API Interfaces**: Request/response type definitions
- **Content Models**: ArchDaily article and material structures  
- **Validation**: Input sanitization and type checking
- **Utilities**: Formatting, API helpers, and common functions

## Environment Variables

### Backend Configuration
```env
# Required
PERPLEXITY_API_KEY=your_api_key_here

# Optional  
PERPLEXITY_API_BASE=https://api.perplexity.ai
APP_HOST=127.0.0.1
APP_PORT=8001
ALLOW_ORIGINS=http://localhost:5173,http://localhost:3000
ENABLE_ARCHDAILY_FORMATTING=true
ENABLE_IMAGE_INSIGHTS=true
ENABLE_MATERIAL_RESEARCH=true
```

## Development Workflow

### Adding New Features
1. **Define Types**: Add TypeScript interfaces in `packages/shared/types/`
2. **Backend Logic**: Implement services in `packages/esi-backend/src/services/`
3. **API Endpoints**: Add routes in `packages/esi-backend/src/main.py`
4. **Frontend Integration**: Update `apps/esi/` components and UI

### Code Quality
```bash
# Linting
pnpm lint

# Type checking
pnpm build

# Testing  
pnpm test
```

## Deployment

### Production Build
```bash
# Build all packages
pnpm build

# Backend production
cd packages/esi-backend
uvicorn src.main:app --host 0.0.0.0 --port 8001

# Frontend production  
cd apps/esi
pnpm build && pnpm preview
```

### Docker (Coming Soon)
```bash
# Full stack deployment
docker-compose up -d
```

## Contributing

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Follow the coding standards**: Use existing patterns and type definitions
4. **Add tests**: Ensure new functionality is tested
5. **Submit a pull request**: Include detailed description of changes

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Roadmap

- [ ] **Streaming Article Generation**: Real-time content updates
- [ ] **Advanced Material Database**: Expanded supplier and specification data
- [ ] **EFace Integration**: Direct design tool connectivity  
- [ ] **User Preferences**: Customizable article formats and contexts
- [ ] **Offline Capabilities**: Local content caching and generation
- [ ] **Multi-language Support**: International architecture content
- [ ] **Advanced Analytics**: User behavior and content performance metrics

## Support

For questions and support:
- **Documentation**: See `/docs` folder for detailed guides
- **Issues**: Report bugs and feature requests via GitHub Issues  
- **Discussions**: Join community discussions for questions and ideas

---

Built with ❤️ by the Aba team. Designed to enhance architectural research and design exploration with professional-grade content generation.
