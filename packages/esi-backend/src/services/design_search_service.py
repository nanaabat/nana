"""Enhanced design search service with ArchDaily-style content generation."""

from __future__ import annotations

import hashlib
import json
import logging
from typing import Any, AsyncIterator, Dict, List, Optional

from ..clients.perplexity_client import PerplexityClient


logger = logging.getLogger(__name__)


def _normalize_query(query: str) -> str:
    """Normalize query for consistent processing."""
    return ' '.join(query.strip().split())


def _cache_key(query: str, context: str = '') -> str:
    """Generate cache key for query and context."""
    normalized = f"{_normalize_query(query)}:{context}"
    return hashlib.sha256(normalized.encode('utf-8')).hexdigest()


class DesignSearchService:
    """Enhanced search service for design queries with ArchDaily-style responses."""

    def __init__(self, client: PerplexityClient) -> None:
        self._client = client

    async def stream_design_search(
        self, 
        query: str, 
        context: str = '',
        enable_archdaily_format: bool = True
    ) -> AsyncIterator[bytes]:
        """Stream design search results with optional ArchDaily formatting."""
        normalized_query = _normalize_query(query)
        
        logger.info('🏗️ ***** starting design search stream')
        logger.debug(f'🔠 {normalized_query = }, {context = }')

        if enable_archdaily_format:
            async for chunk in self._client.stream_design_search(normalized_query, context):
                yield chunk
        else:
            # Fallback to basic search if ArchDaily formatting disabled
            async for chunk in self._client.stream_design_search(normalized_query, context):
                yield chunk

        logger.info('✅ ***** done design search stream')

    async def generate_design_article(
        self,
        query: str,
        context: str = '',
        images: List[str] = None,
        user_preferences: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        """Generate comprehensive design article in ArchDaily style."""
        logger.info('📄 ***** starting design article generation')
        logger.debug(f'🔠 {query = }, {context = }')

        # Generate main commentary
        commentary_data = await self._client.generate_design_commentary(
            query=query,
            context=context,
            images=images or []
        )

        # Structure article in ArchDaily format
        article = await self._format_as_archdaily_article(
            query=query,
            content=commentary_data['content'],
            context=context,
            citations=commentary_data.get('citations', []),
            images=commentary_data.get('images', []),
            user_preferences=user_preferences or {}
        )

        logger.info('✅ ***** design article generation complete')
        return article

    async def get_material_analysis(
        self,
        materials: List[str],
        project_context: str = ''
    ) -> Dict[str, Any]:
        """Get detailed material analysis and sourcing information."""
        logger.info('🧱 ***** starting material analysis')
        logger.debug(f'🔠 {materials = }, {project_context = }')

        analysis = await self._client.get_material_insights(materials, project_context)
        
        # Structure material data
        structured_analysis = await self._structure_material_data(
            content=analysis['content'],
            citations=analysis.get('citations', []),
            materials=materials
        )

        logger.info('✅ ***** material analysis complete')
        return structured_analysis

    async def analyze_design_image(self, image_url: str) -> Dict[str, Any]:
        """Analyze architectural image with comprehensive insights."""
        logger.info('🖼️ ***** starting design image analysis')
        logger.debug(f'🔗 {image_url = }')

        insights = await self._client.get_image_insights(image_url)
        
        # Enhance insights with additional context
        enhanced_insights = await self._enhance_image_insights(insights)

        logger.info('✅ ***** design image analysis complete')
        return enhanced_insights

    async def _format_as_archdaily_article(
        self,
        query: str,
        content: str,
        context: str,
        citations: List[Dict[str, Any]],
        images: List[str],
        user_preferences: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Format content as ArchDaily-style article."""
        logger.info('📝 ***** formatting ArchDaily article')

        # Parse content into sections
        sections = self._parse_content_sections(content)
        
        # Generate article metadata
        title = self._generate_article_title(query, context)
        introduction = self._extract_introduction(content)
        
        # Structure final article
        article = {
            'title': title,
            'introduction': introduction,
            'sections': sections,
            'images': self._process_article_images(images),
            'design_insights': {
                'key_concepts': self._extract_key_concepts(content),
                'materials': self._extract_materials_mentioned(content),
                'techniques': self._extract_techniques(content),
                'environmental_considerations': self._extract_environmental_aspects(content),
            },
            'practical_information': {
                'project_type': self._infer_project_type(query, context),
                'scale': self._infer_project_scale(content),
                'budget_considerations': self._extract_budget_info(content),
            },
            'sources': self._format_sources(citations),
            'related_topics': self._generate_related_topics(query, context),
            'word_count': len(content.split()),
            'reading_time': max(1, len(content.split()) // 200),  # Approximate reading time
        }

        logger.info('✅ ***** ArchDaily article formatting complete')
        return article

    async def _structure_material_data(
        self,
        content: str,
        citations: List[Dict[str, Any]],
        materials: List[str]
    ) -> Dict[str, Any]:
        """Structure material analysis data."""
        return {
            'materials': [
                {
                    'name': material,
                    'specifications': self._extract_material_specs(content, material),
                    'applications': self._extract_material_applications(content, material),
                    'suppliers': self._extract_suppliers(content, material),
                    'sustainability': self._extract_sustainability_info(content, material),
                    'cost_range': self._extract_cost_info(content, material),
                }
                for material in materials
            ],
            'alternatives': self._extract_alternative_materials(content),
            'sourcing_tips': self._extract_sourcing_advice(content),
            'sources': self._format_sources(citations),
        }

    async def _enhance_image_insights(self, insights: Dict[str, Any]) -> Dict[str, Any]:
        """Enhance image insights with additional context."""
        enhanced = insights.copy()
        
        # Add ArchDaily-style analysis
        if insights.get('design_concept'):
            enhanced['editorial_analysis'] = {
                'design_approach': self._analyze_design_approach(insights['design_concept']),
                'spatial_qualities': self._analyze_spatial_qualities(insights.get('spatial_analysis', '')),
                'material_strategy': self._analyze_material_strategy(insights.get('materials_used', [])),
                'contextual_response': insights.get('cultural_context', ''),
            }
        
        # Add practical information
        enhanced['project_details'] = {
            'type': self._classify_project_type(insights),
            'scale': self._estimate_project_scale(insights),
            'completion_status': self._infer_completion_status(insights),
        }
        
        return enhanced

    def _parse_content_sections(self, content: str) -> List[Dict[str, str]]:
        """Parse content into structured sections."""
        # Simple section parsing - can be enhanced with more sophisticated NLP
        paragraphs = [p.strip() for p in content.split('\n\n') if p.strip()]
        
        sections = []
        current_section = {'title': 'Overview', 'content': ''}
        
        for paragraph in paragraphs:
            if len(paragraph) < 100 and ':' not in paragraph and paragraph.isupper():
                # Likely a section header
                if current_section['content']:
                    sections.append(current_section)
                current_section = {'title': paragraph.title(), 'content': ''}
            else:
                current_section['content'] += paragraph + '\n\n'
        
        if current_section['content']:
            sections.append(current_section)
        
        return sections

    def _generate_article_title(self, query: str, context: str) -> str:
        """Generate compelling article title."""
        base_title = query.title()
        if context:
            return f"{base_title}: A Focus on {context.title()}"
        return f"Design Exploration: {base_title}"

    def _extract_introduction(self, content: str) -> str:
        """Extract or generate article introduction (up to 100 words)."""
        paragraphs = [p.strip() for p in content.split('\n\n') if p.strip()]
        if paragraphs:
            intro = paragraphs[0]
            words = intro.split()
            if len(words) > 100:
                return ' '.join(words[:100]) + '...'
            return intro
        return ''

    def _extract_key_concepts(self, content: str) -> List[str]:
        """Extract key design concepts from content."""
        # Simple keyword extraction - can be enhanced with NLP
        concepts = []
        keywords = ['concept', 'approach', 'strategy', 'principle', 'philosophy']
        
        for keyword in keywords:
            if keyword in content.lower():
                # Extract surrounding context
                sentences = content.split('.')
                for sentence in sentences:
                    if keyword in sentence.lower():
                        concept = sentence.strip()
                        if concept and len(concept) < 200:
                            concepts.append(concept)
                        break
        
        return concepts[:5]  # Limit to top 5 concepts

    def _extract_materials_mentioned(self, content: str) -> List[str]:
        """Extract materials mentioned in content."""
        # Common architectural materials
        materials = [
            'concrete', 'steel', 'wood', 'glass', 'brick', 'stone', 'aluminum',
            'timber', 'marble', 'granite', 'copper', 'zinc', 'ceramic', 'bamboo'
        ]
        
        found_materials = []
        content_lower = content.lower()
        
        for material in materials:
            if material in content_lower:
                found_materials.append(material.title())
        
        return found_materials

    def _extract_techniques(self, content: str) -> List[str]:
        """Extract construction/design techniques."""
        techniques = []
        technique_keywords = [
            'prefabrication', 'modular', 'sustainable', 'passive', 'active',
            'parametric', 'biomimetic', 'vernacular', 'contemporary'
        ]
        
        content_lower = content.lower()
        for keyword in technique_keywords:
            if keyword in content_lower:
                techniques.append(keyword.title())
        
        return techniques

    def _extract_environmental_aspects(self, content: str) -> str:
        """Extract environmental considerations."""
        env_keywords = ['sustainability', 'energy', 'climate', 'environment', 'green', 'eco']
        content_lower = content.lower()
        
        for keyword in env_keywords:
            if keyword in content_lower:
                sentences = content.split('.')
                for sentence in sentences:
                    if keyword in sentence.lower():
                        return sentence.strip()
        
        return ''

    def _infer_project_type(self, query: str, context: str) -> str:
        """Infer project type from query and context."""
        query_lower = query.lower()
        
        project_types = {
            'residential': ['house', 'home', 'apartment', 'residential'],
            'commercial': ['office', 'retail', 'shop', 'commercial'],
            'cultural': ['museum', 'gallery', 'theater', 'cultural'],
            'educational': ['school', 'university', 'library', 'educational'],
            'healthcare': ['hospital', 'clinic', 'healthcare', 'medical'],
            'hospitality': ['hotel', 'restaurant', 'hospitality'],
            'infrastructure': ['bridge', 'station', 'infrastructure'],
        }
        
        for project_type, keywords in project_types.items():
            if any(keyword in query_lower for keyword in keywords):
                return project_type
        
        return 'mixed-use'

    def _infer_project_scale(self, content: str) -> str:
        """Infer project scale from content."""
        content_lower = content.lower()
        
        if any(word in content_lower for word in ['tower', 'skyscraper', 'complex', 'campus']):
            return 'large'
        elif any(word in content_lower for word in ['pavilion', 'cabin', 'small', 'tiny']):
            return 'small'
        else:
            return 'medium'

    def _extract_budget_info(self, content: str) -> str:
        """Extract budget-related information."""
        budget_keywords = ['cost', 'budget', 'affordable', 'expensive', 'economic']
        content_lower = content.lower()
        
        for keyword in budget_keywords:
            if keyword in content_lower:
                sentences = content.split('.')
                for sentence in sentences:
                    if keyword in sentence.lower():
                        return sentence.strip()
        
        return ''

    def _process_article_images(self, images: List[str]) -> List[Dict[str, str]]:
        """Process and structure image data for article."""
        return [
            {
                'url': img,
                'caption': f'Design visualization {i+1}',
                'alt_text': f'Architectural design image {i+1}',
            }
            for i, img in enumerate(images[:6])  # Limit to 6 images
        ]

    def _format_sources(self, citations: List[Dict[str, Any]]) -> List[Dict[str, str]]:
        """Format citations as structured sources."""
        formatted = []
        
        for citation in citations:
            if isinstance(citation, dict):
                source = {
                    'title': citation.get('title', ''),
                    'url': citation.get('url', ''),
                    'publisher': citation.get('publisher', ''),
                    'type': 'reference',
                }
                if source['url']:  # Only include if URL is present
                    formatted.append(source)
        
        return formatted

    def _generate_related_topics(self, query: str, context: str) -> List[str]:
        """Generate related topics for further exploration."""
        base_topics = ['sustainable design', 'material innovation', 'spatial design', 'urban planning']
        
        if context:
            context_topics = {
                'structure': ['structural engineering', 'load-bearing design', 'construction methods'],
                'materials': ['material science', 'sustainable materials', 'building specifications'],
                'site': ['site analysis', 'environmental design', 'landscape architecture'],
                'sustainability': ['green building', 'energy efficiency', 'climate-responsive design'],
            }
            
            return context_topics.get(context, base_topics)
        
        return base_topics

    # Helper methods for material analysis
    def _extract_material_specs(self, content: str, material: str) -> str:
        """Extract specifications for a specific material."""
        # Simple implementation - can be enhanced
        sentences = content.split('.')
        for sentence in sentences:
            if material.lower() in sentence.lower() and any(word in sentence.lower() for word in ['spec', 'specification', 'property']):
                return sentence.strip()
        return ''

    def _extract_material_applications(self, content: str, material: str) -> List[str]:
        """Extract applications for a specific material."""
        applications = []
        sentences = content.split('.')
        for sentence in sentences:
            if material.lower() in sentence.lower() and any(word in sentence.lower() for word in ['use', 'application', 'applied']):
                applications.append(sentence.strip())
        return applications[:3]  # Limit to 3 applications

    def _extract_suppliers(self, content: str, material: str) -> List[Dict[str, str]]:
        """Extract supplier information for a material."""
        # Placeholder - would need to be enhanced with actual supplier database
        return []

    def _extract_sustainability_info(self, content: str, material: str) -> str:
        """Extract sustainability information for a material."""
        sentences = content.split('.')
        for sentence in sentences:
            if material.lower() in sentence.lower() and any(word in sentence.lower() for word in ['sustainable', 'eco', 'green', 'environment']):
                return sentence.strip()
        return ''

    def _extract_cost_info(self, content: str, material: str) -> str:
        """Extract cost information for a material."""
        sentences = content.split('.')
        for sentence in sentences:
            if material.lower() in sentence.lower() and any(word in sentence.lower() for word in ['cost', 'price', 'budget', 'expensive', 'affordable']):
                return sentence.strip()
        return ''

    def _extract_alternative_materials(self, content: str) -> List[str]:
        """Extract alternative material suggestions."""
        alternatives = []
        if 'alternative' in content.lower():
            sentences = content.split('.')
            for sentence in sentences:
                if 'alternative' in sentence.lower():
                    alternatives.append(sentence.strip())
        return alternatives[:3]

    def _extract_sourcing_advice(self, content: str) -> List[str]:
        """Extract sourcing advice and tips."""
        advice = []
        keywords = ['source', 'sourcing', 'supplier', 'vendor', 'procurement']
        sentences = content.split('.')
        
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                advice.append(sentence.strip())
        
        return advice[:3]

    # Helper methods for image analysis
    def _analyze_design_approach(self, design_concept: str) -> str:
        """Analyze design approach from concept description."""
        return design_concept[:200] + '...' if len(design_concept) > 200 else design_concept

    def _analyze_spatial_qualities(self, spatial_analysis: str) -> str:
        """Analyze spatial qualities."""
        return spatial_analysis[:200] + '...' if len(spatial_analysis) > 200 else spatial_analysis

    def _analyze_material_strategy(self, materials: List[str]) -> str:
        """Analyze material strategy."""
        if materials:
            return f"Primary materials include {', '.join(materials[:3])}, demonstrating a focus on {materials[0].lower()}-based construction."
        return 'Material strategy not clearly defined.'

    def _classify_project_type(self, insights: Dict[str, Any]) -> str:
        """Classify project type from insights."""
        return 'architectural project'  # Placeholder

    def _estimate_project_scale(self, insights: Dict[str, Any]) -> str:
        """Estimate project scale."""
        return 'medium'  # Placeholder

    def _infer_completion_status(self, insights: Dict[str, Any]) -> str:
        """Infer project completion status."""
        year = insights.get('year')
        if year and isinstance(year, (int, str)):
            try:
                year_int = int(year)
                if year_int <= 2024:
                    return 'completed'
                else:
                    return 'planned'
            except ValueError:
                pass
        return 'unknown'
