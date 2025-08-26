"""Main FastAPI application for ESI backend."""

from __future__ import annotations

import asyncio
import json
import logging
import os
from typing import Any, AsyncIterator, Dict, List, Optional

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, JSONResponse
from pydantic import BaseModel

from .config import load_config
from .logging_setup import configure_logging
from .clients.perplexity_client import PerplexityClient
from .services.design_search_service import DesignSearchService
from .formatters.archdaily_formatter import ArchDailyFormatter


# Configure logging
configure_logging()
logger = logging.getLogger(__name__)


# Pydantic models for request/response
class DesignSearchRequest(BaseModel):
    """Request model for design search."""
    query: str
    context: Optional[str] = ''
    enable_archdaily_format: bool = True
    include_materials: bool = True
    include_images: bool = True


class ArticleGenerationRequest(BaseModel):
    """Request model for article generation."""
    query: str
    context: Optional[str] = ''
    images: Optional[List[str]] = []
    user_preferences: Optional[Dict[str, Any]] = {}


class MaterialAnalysisRequest(BaseModel):
    """Request model for material analysis."""
    materials: List[str]
    project_context: Optional[str] = ''


class ImageAnalysisRequest(BaseModel):
    """Request model for image analysis."""
    image_url: str


class HealthResponse(BaseModel):
    """Health check response."""
    status: str
    service: str
    features: Dict[str, bool]


# Initialize FastAPI app
def create_app() -> FastAPI:
    """Create and configure FastAPI application."""
    
    # Load configuration
    config = load_config()
    
    # Validate required configuration
    if not config.perplexity_api_key:
        raise ValueError('PERPLEXITY_API_KEY environment variable is required')
    
    app = FastAPI(
        title='ESI Backend',
        description='Backend service for ESI design search with ArchDaily-style commentary',
        version='0.1.0',
        docs_url='/docs',
        redoc_url='/redoc',
    )

    # Add CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.allow_origins,
        allow_credentials=True,
        allow_methods=['*'],
        allow_headers=['*'],
    )

    # Initialize services
    perplexity_client = PerplexityClient(config)
    search_service = DesignSearchService(perplexity_client)
    formatter = ArchDailyFormatter()

    # Store services in app state
    app.state.config = config
    app.state.perplexity_client = perplexity_client
    app.state.search_service = search_service
    app.state.formatter = formatter

    @app.on_event('startup')
    async def startup_event():
        """Application startup event."""
        logger.info('🚀 ***** ESI Backend starting up')
        logger.info(f'📍 ***** Server: {config.app_host}:{config.app_port}')
        logger.info(f'🌍 ***** CORS origins: {config.allow_origins}')
        logger.info(f'🎯 ***** ArchDaily formatting: {config.enable_archdaily_formatting}')

    @app.on_event('shutdown')
    async def shutdown_event():
        """Application shutdown event."""
        logger.info('🛑 ***** ESI Backend shutting down')
        await perplexity_client.aclose()

    @app.get('/health', response_model=HealthResponse)
    async def health_check():
        """Health check endpoint."""
        return HealthResponse(
            status='healthy',
            service='esi-backend',
            features={
                'archdaily_formatting': config.enable_archdaily_formatting,
                'image_insights': config.enable_image_insights,
                'material_research': config.enable_material_research,
            }
        )

    @app.post('/api/design-search')
    async def design_search_stream(request: DesignSearchRequest):
        """Stream design search results with ArchDaily formatting."""
        logger.info('🔍 ***** design search request received')
        logger.debug(f'🔠 {request.query = }, {request.context = }')

        if not request.query.strip():
            raise HTTPException(status_code=400, detail='Query cannot be empty')
        
        if len(request.query) > 2000:
            raise HTTPException(status_code=400, detail='Query too long (max 2000 characters)')

        async def event_stream() -> AsyncIterator[bytes]:
            """Generate server-sent events stream."""
            yield b'data: {"type": "stream_start"}\n\n'
            
            try:
                async for chunk in search_service.stream_design_search(
                    query=request.query,
                    context=request.context,
                    enable_archdaily_format=request.enable_archdaily_format
                ):
                    # Process chunk from Perplexity API
                    try:
                        text = chunk.decode('utf-8')
                    except UnicodeDecodeError:
                        continue

                    for line in text.split('\n'):
                        if not line.startswith('data: '):
                            continue
                        
                        payload = line[6:]
                        if payload.strip() == '[DONE]':
                            yield b'data: {"type": "stream_complete"}\n\n'
                            yield b'data: [DONE]\n\n'
                            continue
                        
                        try:
                            obj = json.loads(payload)
                        except json.JSONDecodeError:
                            continue

                        # Forward content tokens
                        choices = obj.get('choices', [])
                        for choice in choices:
                            delta = choice.get('delta', {})
                            token = delta.get('content')
                            if token:
                                yield f'data: {json.dumps({"type": "content_token", "token": token})}\n\n'.encode('utf-8')

                        # Handle final data (citations, images)
                        if obj.get('citations') or obj.get('images'):
                            final_data = {
                                'type': 'final',
                                'citations': obj.get('citations', []),
                                'images': obj.get('images', []),
                            }
                            yield f'data: {json.dumps(final_data)}\n\n'.encode('utf-8')

            except Exception as e:
                logger.error(f'❌ Stream error: {e}')
                error_data = {
                    'type': 'error',
                    'message': 'Stream processing error',
                    'details': str(e)
                }
                yield f'data: {json.dumps(error_data)}\n\n'.encode('utf-8')

        return StreamingResponse(
            event_stream(),
            media_type='text/event-stream',
            headers={
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
                'X-Accel-Buffering': 'no',  # Disable nginx buffering
            }
        )

    @app.post('/api/generate-article')
    async def generate_design_article(request: ArticleGenerationRequest):
        """Generate comprehensive design article in ArchDaily style."""
        logger.info('📝 ***** article generation request received')
        logger.debug(f'🔠 {request.query = }, {request.context = }')

        if not request.query.strip():
            raise HTTPException(status_code=400, detail='Query cannot be empty')

        try:
            # Generate article content
            article_data = await search_service.generate_design_article(
                query=request.query,
                context=request.context,
                images=request.images,
                user_preferences=request.user_preferences
            )

            # Format with ArchDaily style
            if config.enable_archdaily_formatting:
                formatted_article = formatter.format_design_article(
                    title=article_data.get('title', request.query),
                    content=article_data.get('content', ''),
                    images=article_data.get('images', []),
                    citations=article_data.get('sources', []),
                    metadata=article_data.get('metadata', {})
                )
                return JSONResponse(formatted_article)
            else:
                return JSONResponse(article_data)

        except Exception as e:
            logger.error(f'❌ Article generation error: {e}')
            raise HTTPException(status_code=500, detail=f'Article generation failed: {str(e)}')

    @app.post('/api/analyze-materials')
    async def analyze_materials(request: MaterialAnalysisRequest):
        """Analyze materials and provide sourcing information."""
        logger.info('🧱 ***** material analysis request received')
        logger.debug(f'🔠 {request.materials = }, {request.project_context = }')

        if not request.materials:
            raise HTTPException(status_code=400, detail='Materials list cannot be empty')

        try:
            # Get material analysis
            analysis = await search_service.get_material_analysis(
                materials=request.materials,
                project_context=request.project_context
            )

            # Format as material spotlight if enabled
            if config.enable_archdaily_formatting:
                spotlight = formatter.format_material_spotlight(
                    materials=request.materials,
                    content=analysis.get('content', ''),
                    context=request.project_context
                )
                return JSONResponse(spotlight)
            else:
                return JSONResponse(analysis)

        except Exception as e:
            logger.error(f'❌ Material analysis error: {e}')
            raise HTTPException(status_code=500, detail=f'Material analysis failed: {str(e)}')

    @app.post('/api/analyze-image')
    async def analyze_design_image(request: ImageAnalysisRequest):
        """Analyze architectural image with comprehensive insights."""
        logger.info('🖼️ ***** image analysis request received')
        logger.debug(f'🔗 {request.image_url = }')

        if not request.image_url.strip():
            raise HTTPException(status_code=400, detail='Image URL cannot be empty')

        # Basic URL validation
        if not request.image_url.startswith(('http://', 'https://')):
            raise HTTPException(status_code=400, detail='Invalid image URL format')

        try:
            # Analyze image
            insights = await search_service.analyze_design_image(request.image_url)

            # Format as project feature if enabled
            if config.enable_archdaily_formatting and insights.get('project_name'):
                feature = formatter.format_project_feature(
                    project_data=insights,
                    analysis_content=insights.get('design_concept', '')
                )
                return JSONResponse(feature)
            else:
                return JSONResponse(insights)

        except Exception as e:
            logger.error(f'❌ Image analysis error: {e}')
            raise HTTPException(status_code=500, detail=f'Image analysis failed: {str(e)}')

    @app.get('/api/status')
    async def get_service_status():
        """Get detailed service status."""
        return JSONResponse({
            'service': 'esi-backend',
            'version': '0.1.0',
            'status': 'running',
            'features': {
                'design_search': True,
                'article_generation': config.enable_archdaily_formatting,
                'material_analysis': config.enable_material_research,
                'image_analysis': config.enable_image_insights,
            },
            'configuration': {
                'archdaily_formatting': config.enable_archdaily_formatting,
                'cors_origins': config.allow_origins,
                'timeout_seconds': config.request_timeout_seconds,
            }
        })

    return app


# Create app instance
app = create_app()


if __name__ == '__main__':
    import uvicorn
    
    config = load_config()
    uvicorn.run(
        'main:app',
        host=config.app_host,
        port=config.app_port,
        reload=True,
        log_level='info'
    )
