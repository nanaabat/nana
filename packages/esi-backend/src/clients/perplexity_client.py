"""Enhanced Perplexity client for ESI backend with ArchDaily formatting support."""

from __future__ import annotations

import json
import logging
from typing import Any, AsyncIterator, Dict, Optional

import httpx

from ..config import AppConfig


logger = logging.getLogger(__name__)


class PerplexityClient:
    """Enhanced Perplexity API client with ArchDaily-style content generation."""

    def __init__(self, config: AppConfig) -> None:
        self._base = config.perplexity_api_base
        self._api_key = config.perplexity_api_key
        self._timeout = config.request_timeout_seconds
        self._client = httpx.AsyncClient(
            base_url=self._base,
            timeout=httpx.Timeout(self._timeout, read=self._timeout),
            headers={
                'Authorization': f'Bearer {self._api_key}',
                'Accept': 'application/json',
                'Content-Type': 'application/json',
            },
        )

    async def aclose(self) -> None:
        """Close the HTTP client."""
        await self._client.aclose()

    async def stream_design_search(self, query: str, context: str = '') -> AsyncIterator[bytes]:
        """Stream design search results with ArchDaily-style formatting."""
        system_prompt = self._get_archdaily_system_prompt(context)
        
        payload: Dict[str, Any] = {
            'model': 'sonar-pro',
            'return_citations': True,
            'return_images': True,
            'stream': True,
            'temperature': 0.2,
            'top_p': 0.9,
            'max_tokens': 800,
            'messages': [
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': self._format_design_query(query, context)},
            ],
        }

        logger.info('🚀 ***** starting ArchDaily-style design search stream')
        logger.debug(f'🧾 {payload = }')

        async with self._client.stream('POST', '/chat/completions', json=payload) as response:
            response.raise_for_status()
            async for chunk in response.aiter_bytes():
                yield chunk
        
        logger.info('✅ ***** done ArchDaily-style design search stream')

    async def generate_design_commentary(
        self, 
        query: str, 
        context: str = '',
        images: list[str] = None
    ) -> Dict[str, Any]:
        """Generate detailed design commentary in ArchDaily style."""
        system_prompt = (
            "You are a senior architectural writer for ArchDaily. Create a comprehensive design article "
            "that follows ArchDaily's editorial style: professional, insightful, and accessible. "
            "Structure your response as a detailed analysis with clear sections covering design concept, "
            "spatial organization, materials, environmental considerations, and cultural context. "
            "Write in third person, use precise architectural terminology, and maintain an analytical tone."
        )
        
        user_prompt = self._format_commentary_query(query, context, images or [])
        
        payload: Dict[str, Any] = {
            'model': 'sonar-pro',
            'return_citations': True,
            'return_images': True,
            'temperature': 0.3,
            'top_p': 0.9,
            'max_tokens': 1200,
            'messages': [
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': user_prompt},
            ],
        }

        logger.info('📝 ***** generating design commentary')
        logger.debug(f'🧾 {payload = }')

        resp = await self._client.post('/chat/completions', json=payload)
        resp.raise_for_status()
        data = resp.json()
        
        content = self._extract_content(data)
        citations = data.get('citations', [])
        
        logger.info('✅ ***** design commentary generated')
        
        return {
            'content': content,
            'citations': citations,
            'images': data.get('images', []),
        }

    async def get_material_insights(self, materials: list[str], context: str = '') -> Dict[str, Any]:
        """Get detailed material insights and supplier information."""
        system_prompt = (
            "You are a materials specialist for architectural projects. Provide detailed information "
            "about specified materials including technical specifications, applications, suppliers, "
            "sustainability considerations, and cost implications. Format as structured data."
        )
        
        materials_list = ', '.join(materials)
        user_prompt = (
            f"Analyze these materials for a {context} project: {materials_list}. "
            "For each material, provide: specifications, typical applications, "
            "reputable suppliers with contact information, sustainability ratings, "
            "and estimated cost ranges. Include alternative material suggestions."
        )
        
        payload: Dict[str, Any] = {
            'model': 'sonar-pro',
            'return_citations': True,
            'temperature': 0.1,
            'max_tokens': 800,
            'messages': [
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': user_prompt},
            ],
        }

        logger.info('🧱 ***** analyzing materials')
        
        resp = await self._client.post('/chat/completions', json=payload)
        resp.raise_for_status()
        data = resp.json()
        
        logger.info('✅ ***** material analysis complete')
        
        return {
            'content': self._extract_content(data),
            'citations': data.get('citations', []),
        }

    async def get_image_insights(self, image_url: str) -> Dict[str, Any]:
        """Analyze architectural project from image with ArchDaily-style insights."""
        system_prompt = (
            "You are an expert architectural critic and researcher. Analyze the provided image "
            "and return comprehensive project information in JSON format. Include: project_name, "
            "architect_name, location, year, design_concept, materials_used, spatial_analysis, "
            "environmental_strategy, cultural_context, and credible sources."
        )

        user_content = [
            {
                'type': 'text',
                'text': (
                    "Analyze this architectural project image. Identify the project and provide "
                    "detailed design analysis in the style of ArchDaily. Include technical details, "
                    "design intentions, and contextual analysis. Return structured JSON data."
                )
            },
            {
                'type': 'image_url',
                'image_url': {'url': image_url}
            }
        ]

        payload: Dict[str, Any] = {
            'model': 'sonar-pro',
            'return_citations': True,
            'messages': [
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': user_content},
            ],
        }

        logger.info('🖼️ ***** analyzing architectural image')
        logger.debug(f'🧾 image_url = {image_url}')

        resp = await self._client.post('/chat/completions', json=payload)
        resp.raise_for_status()
        data = resp.json()

        content = self._extract_content(data)
        insights = self._parse_image_insights(content)
        
        # Add citations to sources
        citations = data.get('citations', [])
        if citations:
            insights['sources'] = insights.get('sources', []) + [
                self._normalize_citation(cit) for cit in citations
            ]

        logger.info('✅ ***** architectural image analysis complete')
        logger.debug(f'📦 {insights = }')
        
        return insights

    def _get_archdaily_system_prompt(self, context: str) -> str:
        """Get system prompt for ArchDaily-style content generation."""
        base_prompt = (
            "You are Aba Esi, an expert architectural writer and design consultant. "
            "Create content in the style of ArchDaily: professional, insightful, and comprehensive. "
            "Structure your writing with clear sections, use precise architectural terminology, "
            "and provide actionable design insights. Never include citation markers like [1], [2] - "
            "sources will be handled separately."
        )
        
        if context:
            context_prompts = {
                'structure': "Focus on structural systems, load-bearing elements, and construction methodology.",
                'materials': "Emphasize material selection, properties, applications, and sourcing.",
                'site': "Analyze site conditions, environmental factors, and contextual integration.",
                'sustainability': "Highlight environmental strategies, energy efficiency, and sustainable practices.",
                'landscape': "Focus on landscape integration, plant selection, and outdoor spaces.",
            }
            
            context_addition = context_prompts.get(context, f"Focus on {context} aspects of the design.")
            return f"{base_prompt} {context_addition}"
        
        return base_prompt

    def _format_design_query(self, query: str, context: str) -> str:
        """Format the user query for design search."""
        if context:
            return f"Design query: {query}. Please focus on {context} considerations and provide comprehensive analysis."
        return f"Design query: {query}. Provide comprehensive architectural analysis and design insights."

    def _format_commentary_query(self, query: str, context: str, images: list[str]) -> str:
        """Format query for design commentary generation."""
        base_query = (
            f"Create a detailed architectural analysis for: {query}. "
            "Write in ArchDaily style with sections covering design concept, spatial organization, "
            "materials, environmental considerations, and cultural context."
        )
        
        if context:
            base_query += f" Focus particularly on {context} aspects."
        
        if images:
            base_query += f" Consider these reference images: {', '.join(images[:3])}"
        
        return base_query

    def _extract_content(self, response_data: Dict[str, Any]) -> str:
        """Extract content from Perplexity response."""
        content = ((response_data.get('choices') or [{}])[0].get('message') or {}).get('content') or ''
        
        if isinstance(content, list):
            # Handle list content format
            content = ''.join(part.get('text', '') for part in content if isinstance(part, dict))
        
        return str(content).strip()

    def _parse_image_insights(self, content: str) -> Dict[str, Any]:
        """Parse image insights from content string."""
        default_insights = {
            'project_name': None,
            'architect_name': None,
            'location': None,
            'year': None,
            'design_concept': '',
            'materials_used': [],
            'spatial_analysis': '',
            'environmental_strategy': '',
            'cultural_context': '',
            'sources': [],
        }
        
        try:
            # Try to parse as JSON first
            txt = content.strip()
            if txt.startswith('```'):
                # Remove code fence markers
                txt = txt.strip('`').strip()
                start = txt.find('{')
                end = txt.rfind('}')
                if start != -1 and end != -1:
                    txt = txt[start:end+1]
            
            insights = json.loads(txt)
            
            # Ensure all required keys exist
            for key, default_value in default_insights.items():
                insights.setdefault(key, default_value)
            
            return insights
            
        except (json.JSONDecodeError, ValueError) as e:
            logger.warning(f'⚠️ Failed to parse insights JSON: {e}')
            
            # Fallback: extract basic information from text
            insights = default_insights.copy()
            insights['design_concept'] = content[:500] + '...' if len(content) > 500 else content
            
            return insights

    def _normalize_citation(self, citation: Any) -> Dict[str, str]:
        """Normalize citation to standard format."""
        if isinstance(citation, str):
            return {'title': citation, 'url': citation, 'publisher': ''}
        elif isinstance(citation, dict):
            return {
                'title': citation.get('title', citation.get('url', '')),
                'url': citation.get('url', citation.get('source', citation.get('link', ''))),
                'publisher': citation.get('publisher', citation.get('site', '')),
            }
        else:
            return {'title': '', 'url': '', 'publisher': ''}
