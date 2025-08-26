"""ArchDaily-style content formatter for design articles."""

from __future__ import annotations

import logging
import re
from typing import Any, Dict, List, Optional
from datetime import datetime


logger = logging.getLogger(__name__)


class ArchDailyFormatter:
    """Format design content in ArchDaily editorial style."""

    def __init__(self) -> None:
        self.word_count_target = 700  # Target word count for articles
        self.intro_word_limit = 100   # Introduction word limit

    def format_design_article(
        self,
        title: str,
        content: str,
        images: List[Dict[str, str]] = None,
        citations: List[Dict[str, str]] = None,
        metadata: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        """Format content as ArchDaily-style design article."""
        logger.info('📰 ***** formatting ArchDaily article')
        
        formatted_article = {
            'metadata': self._create_article_metadata(title, metadata or {}),
            'header': self._format_article_header(title, content),
            'introduction': self._extract_and_format_introduction(content),
            'main_content': self._format_main_content(content),
            'design_analysis': self._create_design_analysis_section(content),
            'technical_details': self._extract_technical_details(content),
            'images': self._format_image_gallery(images or []),
            'project_information': self._extract_project_information(content, metadata or {}),
            'sources_and_credits': self._format_sources(citations or []),
            'related_content': self._generate_related_content(title, content),
            'reading_stats': self._calculate_reading_stats(content),
        }

        logger.info('✅ ***** ArchDaily article formatting complete')
        return formatted_article

    def format_material_spotlight(
        self,
        materials: List[str],
        content: str,
        context: str = ''
    ) -> Dict[str, Any]:
        """Format material information in ArchDaily spotlight style."""
        logger.info('🧱 ***** formatting material spotlight')
        
        spotlight = {
            'title': f'Material Spotlight: {", ".join(materials[:3])}',
            'introduction': self._create_material_introduction(materials, context),
            'material_profiles': self._create_material_profiles(materials, content),
            'application_examples': self._extract_application_examples(content),
            'sourcing_guide': self._create_sourcing_guide(content),
            'sustainability_focus': self._extract_sustainability_focus(content),
            'cost_considerations': self._extract_cost_analysis(content),
            'specification_sheets': self._create_specification_summary(materials, content),
        }

        logger.info('✅ ***** material spotlight formatting complete')
        return spotlight

    def format_project_feature(
        self,
        project_data: Dict[str, Any],
        analysis_content: str
    ) -> Dict[str, Any]:
        """Format project information as ArchDaily feature."""
        logger.info('🏗️ ***** formatting project feature')
        
        feature = {
            'project_header': self._create_project_header(project_data),
            'project_description': self._format_project_description(analysis_content),
            'design_concept': self._extract_design_concept(analysis_content),
            'spatial_organization': self._analyze_spatial_organization(analysis_content),
            'material_palette': self._create_material_palette(project_data, analysis_content),
            'environmental_strategy': self._extract_environmental_strategy(analysis_content),
            'cultural_context': self._analyze_cultural_context(analysis_content),
            'technical_innovation': self._highlight_technical_aspects(analysis_content),
            'project_credits': self._format_project_credits(project_data),
            'specifications': self._create_project_specifications(project_data),
        }

        logger.info('✅ ***** project feature formatting complete')
        return feature

    def _create_article_metadata(self, title: str, metadata: Dict[str, Any]) -> Dict[str, Any]:
        """Create article metadata in ArchDaily format."""
        return {
            'title': title,
            'publication_date': datetime.now().strftime('%B %d, %Y'),
            'author': 'Aba Esi Design Team',
            'category': metadata.get('category', 'Architecture'),
            'tags': metadata.get('tags', ['design', 'architecture', 'innovation']),
            'location': metadata.get('location', ''),
            'project_year': metadata.get('year', ''),
            'article_type': 'design_analysis',
        }

    def _format_article_header(self, title: str, content: str) -> Dict[str, str]:
        """Format article header with compelling headline and subheading."""
        # Extract key themes for subheading
        key_themes = self._extract_key_themes(content)
        subheading = f"Exploring {', '.join(key_themes[:3])}" if key_themes else ""
        
        return {
            'headline': title,
            'subheading': subheading,
            'hero_image_caption': 'Design exploration and architectural analysis',
        }

    def _extract_and_format_introduction(self, content: str) -> Dict[str, str]:
        """Extract and format introduction following ArchDaily style."""
        paragraphs = [p.strip() for p in content.split('\n\n') if p.strip()]
        
        if not paragraphs:
            return {'text': '', 'word_count': 0}
        
        # Use first paragraph as base for introduction
        intro_text = paragraphs[0]
        
        # Ensure it's within word limit
        words = intro_text.split()
        if len(words) > self.intro_word_limit:
            intro_text = ' '.join(words[:self.intro_word_limit]) + '...'
        
        # Polish for ArchDaily style
        intro_text = self._polish_introduction_text(intro_text)
        
        return {
            'text': intro_text,
            'word_count': len(intro_text.split()),
            'style': 'engaging_summary',
        }

    def _format_main_content(self, content: str) -> Dict[str, Any]:
        """Format main content in ArchDaily editorial structure."""
        sections = self._parse_content_into_sections(content)
        
        formatted_sections = []
        for section in sections:
            formatted_section = {
                'heading': section.get('title', ''),
                'content': self._polish_section_content(section.get('content', '')),
                'word_count': len(section.get('content', '').split()),
                'style': 'analytical',
            }
            formatted_sections.append(formatted_section)
        
        return {
            'sections': formatted_sections,
            'total_word_count': sum(section['word_count'] for section in formatted_sections),
            'reading_flow': 'progressive_detail',
        }

    def _create_design_analysis_section(self, content: str) -> Dict[str, Any]:
        """Create focused design analysis section."""
        analysis = {
            'design_principles': self._extract_design_principles(content),
            'spatial_concepts': self._extract_spatial_concepts(content),
            'material_strategy': self._analyze_material_strategy(content),
            'contextual_response': self._analyze_contextual_response(content),
            'innovation_highlights': self._identify_innovations(content),
        }
        
        return {
            'title': 'Design Analysis',
            'analysis': analysis,
            'key_insights': self._generate_key_insights(analysis),
        }

    def _extract_technical_details(self, content: str) -> Dict[str, Any]:
        """Extract technical details in structured format."""
        return {
            'construction_method': self._extract_construction_details(content),
            'structural_system': self._extract_structural_info(content),
            'building_systems': self._extract_building_systems(content),
            'sustainability_features': self._extract_sustainability_features(content),
            'performance_metrics': self._extract_performance_data(content),
        }

    def _format_image_gallery(self, images: List[Dict[str, str]]) -> Dict[str, Any]:
        """Format image gallery with ArchDaily-style captions."""
        formatted_images = []
        
        for i, img in enumerate(images):
            formatted_img = {
                'url': img.get('url', ''),
                'caption': img.get('caption', f'Design visualization {i+1}'),
                'alt_text': img.get('alt_text', f'Architectural image {i+1}'),
                'credit': img.get('credit', ''),
                'category': self._categorize_image(img.get('caption', '')),
                'order': i + 1,
            }
            formatted_images.append(formatted_img)
        
        return {
            'images': formatted_images,
            'layout_style': 'mixed_grid',
            'total_count': len(formatted_images),
        }

    def _extract_project_information(self, content: str, metadata: Dict[str, Any]) -> Dict[str, Any]:
        """Extract structured project information."""
        return {
            'project_type': self._classify_project_type(content, metadata),
            'scale': self._determine_project_scale(content),
            'program': self._extract_building_program(content),
            'site_characteristics': self._analyze_site_context(content),
            'client_requirements': self._extract_client_needs(content),
            'design_constraints': self._identify_constraints(content),
            'timeline': self._extract_timeline_info(metadata),
        }

    def _format_sources(self, citations: List[Dict[str, str]]) -> Dict[str, Any]:
        """Format sources and credits in ArchDaily style."""
        formatted_sources = []
        
        for citation in citations:
            formatted_source = {
                'title': citation.get('title', ''),
                'url': citation.get('url', ''),
                'publisher': citation.get('publisher', ''),
                'type': self._classify_source_type(citation),
                'credibility': self._assess_source_credibility(citation),
            }
            formatted_sources.append(formatted_source)
        
        return {
            'sources': formatted_sources,
            'source_count': len(formatted_sources),
            'credibility_score': self._calculate_overall_credibility(formatted_sources),
        }

    def _generate_related_content(self, title: str, content: str) -> Dict[str, Any]:
        """Generate related content suggestions."""
        topics = self._extract_key_themes(content)
        
        return {
            'related_topics': topics[:5],
            'suggested_searches': self._generate_search_suggestions(title, topics),
            'similar_projects': self._suggest_similar_projects(content),
            'further_reading': self._suggest_further_reading(topics),
        }

    def _calculate_reading_stats(self, content: str) -> Dict[str, Any]:
        """Calculate reading statistics."""
        word_count = len(content.split())
        
        return {
            'word_count': word_count,
            'reading_time_minutes': max(1, word_count // 200),
            'complexity_level': self._assess_content_complexity(content),
            'target_audience': 'design_professionals',
        }

    # Material spotlight specific methods
    def _create_material_introduction(self, materials: List[str], context: str) -> str:
        """Create engaging introduction for material spotlight."""
        if len(materials) == 1:
            intro = f"{materials[0].title()} stands as a defining element in contemporary architecture"
        else:
            intro = f"The combination of {', '.join(materials[:-1])} and {materials[-1]} creates compelling design possibilities"
        
        if context:
            intro += f", particularly in {context} applications"
        
        intro += ". This spotlight examines their properties, applications, and design potential."
        
        return intro

    def _create_material_profiles(self, materials: List[str], content: str) -> List[Dict[str, Any]]:
        """Create detailed profiles for each material."""
        profiles = []
        
        for material in materials:
            profile = {
                'name': material.title(),
                'description': self._extract_material_description(material, content),
                'key_properties': self._extract_material_properties(material, content),
                'typical_applications': self._extract_material_applications(material, content),
                'design_considerations': self._extract_design_considerations(material, content),
                'cost_range': self._extract_cost_range(material, content),
                'sustainability_profile': self._extract_sustainability_profile(material, content),
            }
            profiles.append(profile)
        
        return profiles

    # Helper methods for content processing
    def _extract_key_themes(self, content: str) -> List[str]:
        """Extract key themes from content."""
        # Simple keyword extraction - can be enhanced with NLP
        themes = []
        theme_patterns = [
            r'sustainability?',
            r'innovation?',
            r'material?',
            r'spatial',
            r'context(?:ual)?',
            r'environment(?:al)?',
            r'structure(?:al)?',
            r'design',
        ]
        
        content_lower = content.lower()
        for pattern in theme_patterns:
            if re.search(pattern, content_lower):
                theme = re.search(pattern, content_lower).group()
                themes.append(theme.replace('?', '').title())
        
        return list(set(themes))  # Remove duplicates

    def _polish_introduction_text(self, text: str) -> str:
        """Polish introduction text for ArchDaily style."""
        # Ensure professional tone and engaging start
        if not text.strip():
            return text
        
        # Capitalize first letter
        text = text.strip()
        if text:
            text = text[0].upper() + text[1:]
        
        # Ensure it ends with period
        if not text.endswith('.'):
            text += '.'
        
        return text

    def _parse_content_into_sections(self, content: str) -> List[Dict[str, str]]:
        """Parse content into logical sections."""
        paragraphs = [p.strip() for p in content.split('\n\n') if p.strip()]
        
        sections = []
        current_section = {'title': 'Overview', 'content': ''}
        
        for paragraph in paragraphs:
            # Simple heuristic for section breaks
            if len(paragraph) < 100 and paragraph.count('.') <= 1:
                # Likely a section header
                if current_section['content'].strip():
                    sections.append(current_section)
                current_section = {'title': paragraph.strip(), 'content': ''}
            else:
                current_section['content'] += paragraph + '\n\n'
        
        # Add final section
        if current_section['content'].strip():
            sections.append(current_section)
        
        return sections

    def _polish_section_content(self, content: str) -> str:
        """Polish section content for readability."""
        # Basic text cleanup
        content = content.strip()
        
        # Ensure proper paragraph spacing
        content = re.sub(r'\n{3,}', '\n\n', content)
        
        # Ensure sentences end with periods
        sentences = content.split('.')
        polished_sentences = []
        
        for sentence in sentences:
            sentence = sentence.strip()
            if sentence and not sentence.endswith(('.', '!', '?')):
                sentence += '.'
            if sentence:
                polished_sentences.append(sentence)
        
        return ' '.join(polished_sentences)

    def _extract_design_principles(self, content: str) -> List[str]:
        """Extract design principles mentioned in content."""
        principles = []
        principle_keywords = [
            'principle', 'approach', 'philosophy', 'concept', 'strategy',
            'methodology', 'framework', 'vision', 'intent'
        ]
        
        sentences = content.split('.')
        for sentence in sentences:
            for keyword in principle_keywords:
                if keyword in sentence.lower():
                    principles.append(sentence.strip())
                    break
        
        return principles[:5]  # Limit to top 5

    def _extract_spatial_concepts(self, content: str) -> List[str]:
        """Extract spatial design concepts."""
        spatial_keywords = [
            'space', 'spatial', 'volume', 'circulation', 'flow',
            'layout', 'organization', 'sequence', 'hierarchy'
        ]
        
        concepts = []
        sentences = content.split('.')
        for sentence in sentences:
            for keyword in spatial_keywords:
                if keyword in sentence.lower():
                    concepts.append(sentence.strip())
                    break
        
        return concepts[:3]

    def _categorize_image(self, caption: str) -> str:
        """Categorize image based on caption."""
        caption_lower = caption.lower()
        
        categories = {
            'exterior': ['exterior', 'facade', 'outside', 'elevation'],
            'interior': ['interior', 'inside', 'room', 'space'],
            'detail': ['detail', 'close', 'material', 'texture'],
            'plan': ['plan', 'drawing', 'diagram', 'section'],
            'context': ['context', 'site', 'surroundings', 'landscape'],
        }
        
        for category, keywords in categories.items():
            if any(keyword in caption_lower for keyword in keywords):
                return category
        
        return 'general'

    def _classify_project_type(self, content: str, metadata: Dict[str, Any]) -> str:
        """Classify project type."""
        # Check metadata first
        if 'project_type' in metadata:
            return metadata['project_type']
        
        # Analyze content
        content_lower = content.lower()
        project_types = {
            'residential': ['house', 'home', 'apartment', 'residential'],
            'commercial': ['office', 'retail', 'commercial', 'workplace'],
            'cultural': ['museum', 'gallery', 'cultural', 'arts'],
            'educational': ['school', 'university', 'educational', 'learning'],
            'hospitality': ['hotel', 'restaurant', 'hospitality'],
            'healthcare': ['hospital', 'clinic', 'healthcare', 'medical'],
        }
        
        for project_type, keywords in project_types.items():
            if any(keyword in content_lower for keyword in keywords):
                return project_type
        
        return 'mixed-use'

    def _assess_content_complexity(self, content: str) -> str:
        """Assess content complexity level."""
        word_count = len(content.split())
        avg_sentence_length = word_count / max(1, content.count('.'))
        
        if avg_sentence_length > 25 and word_count > 1000:
            return 'advanced'
        elif avg_sentence_length > 15 or word_count > 500:
            return 'intermediate'
        else:
            return 'accessible'

    def _classify_source_type(self, citation: Dict[str, str]) -> str:
        """Classify source type."""
        url = citation.get('url', '').lower()
        
        if 'archdaily.com' in url:
            return 'architectural_media'
        elif any(domain in url for domain in ['dezeen.com', 'designboom.com']):
            return 'design_media'
        elif any(domain in url for domain in ['.edu', 'academic']):
            return 'academic'
        elif 'architect' in url:
            return 'professional_firm'
        else:
            return 'general'

    def _assess_source_credibility(self, citation: Dict[str, str]) -> str:
        """Assess source credibility."""
        source_type = self._classify_source_type(citation)
        
        credibility_map = {
            'architectural_media': 'high',
            'design_media': 'high',
            'academic': 'very_high',
            'professional_firm': 'high',
            'general': 'medium',
        }
        
        return credibility_map.get(source_type, 'medium')

    def _calculate_overall_credibility(self, sources: List[Dict[str, Any]]) -> str:
        """Calculate overall credibility score."""
        if not sources:
            return 'unknown'
        
        credibility_scores = {'very_high': 4, 'high': 3, 'medium': 2, 'low': 1}
        total_score = sum(credibility_scores.get(s.get('credibility', 'medium'), 2) for s in sources)
        avg_score = total_score / len(sources)
        
        if avg_score >= 3.5:
            return 'very_high'
        elif avg_score >= 2.5:
            return 'high'
        elif avg_score >= 1.5:
            return 'medium'
        else:
            return 'low'

    def _analyze_material_strategy(self, content: str) -> str:
        """Analyze material strategy from content."""
        materials = self._extract_materials_mentioned(content)
        if materials:
            return f"The design employs {', '.join(materials[:3])} as primary materials, demonstrating a strategic approach to material selection that balances aesthetic goals with functional requirements."
        
        # Look for material-related sentences
        sentences = content.split('.')
        for sentence in sentences:
            for keyword in ['material', 'concrete', 'steel', 'wood', 'glass', 'stone']:
                if keyword in sentence.lower():
                    return sentence.strip()
        
        return 'Material strategy focuses on contextual appropriateness and sustainable selection.'

    def _analyze_contextual_response(self, content: str) -> str:
        """Analyze contextual response from content."""
        sentences = content.split('.')
        for sentence in sentences:
            for keyword in ['context', 'site', 'environment', 'location', 'setting']:
                if keyword in sentence.lower():
                    return sentence.strip()
        return 'The design responds thoughtfully to its contextual environment.'

    def _identify_innovations(self, content: str) -> List[str]:
        """Identify innovative aspects from content."""
        innovations = []
        innovation_keywords = [
            'innovative', 'novel', 'breakthrough', 'cutting-edge', 'pioneering',
            'revolutionary', 'advanced', 'state-of-the-art', 'experimental'
        ]
        
        sentences = content.split('.')
        for sentence in sentences:
            for keyword in innovation_keywords:
                if keyword in sentence.lower():
                    innovations.append(sentence.strip())
                    break
        
        return innovations[:3]  # Limit to top 3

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

    def _generate_key_insights(self, analysis: Dict[str, Any]) -> List[str]:
        """Generate key insights from design analysis."""
        insights = []
        if analysis.get('design_principles'):
            insights.append("Design principles drive the conceptual framework")
        if analysis.get('material_strategy'):
            insights.append("Material selection supports design intent")
        if analysis.get('spatial_concepts'):
            insights.append("Spatial organization enhances user experience")
        return insights[:5]

    def _extract_construction_details(self, content: str) -> str:
        """Extract construction method details."""
        keywords = ['construction', 'build', 'assembly', 'fabrication']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Construction details not specified'

    def _extract_structural_info(self, content: str) -> str:
        """Extract structural system information."""
        keywords = ['structure', 'structural', 'frame', 'support', 'beam', 'column']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Structural system not detailed'

    def _extract_building_systems(self, content: str) -> str:
        """Extract building systems information."""
        keywords = ['hvac', 'mechanical', 'electrical', 'plumbing', 'systems']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Building systems not specified'

    def _extract_sustainability_features(self, content: str) -> str:
        """Extract sustainability features."""
        keywords = ['sustainable', 'green', 'eco', 'energy', 'environment']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Sustainability features not detailed'

    def _extract_performance_data(self, content: str) -> str:
        """Extract performance metrics."""
        keywords = ['performance', 'efficiency', 'rating', 'metric']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Performance data not available'

    def _determine_project_scale(self, content: str) -> str:
        """Determine project scale."""
        if any(word in content.lower() for word in ['large', 'massive', 'complex', 'tower']):
            return 'large'
        elif any(word in content.lower() for word in ['small', 'compact', 'minimal', 'tiny']):
            return 'small'
        return 'medium'

    def _extract_building_program(self, content: str) -> str:
        """Extract building program."""
        keywords = ['program', 'function', 'use', 'purpose']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Building program not specified'

    def _analyze_site_context(self, content: str) -> str:
        """Analyze site characteristics."""
        keywords = ['site', 'location', 'context', 'setting', 'environment']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Site characteristics not detailed'

    def _extract_client_needs(self, content: str) -> str:
        """Extract client requirements."""
        keywords = ['client', 'requirement', 'need', 'request', 'brief']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Client requirements not specified'

    def _identify_constraints(self, content: str) -> str:
        """Identify design constraints."""
        keywords = ['constraint', 'limitation', 'challenge', 'restriction']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Design constraints not identified'

    def _extract_timeline_info(self, metadata: Dict[str, Any]) -> str:
        """Extract timeline information."""
        year = metadata.get('year', '')
        if year:
            return f"Completed in {year}"
        return 'Timeline not specified'

    def _generate_search_suggestions(self, title: str, topics: List[str]) -> List[str]:
        """Generate search suggestions."""
        base_suggestions = ['sustainable design', 'innovative architecture', 'material research']
        return base_suggestions + topics[:2]

    def _suggest_similar_projects(self, content: str) -> List[str]:
        """Suggest similar projects."""
        return ['Contemporary residential', 'Sustainable architecture', 'Innovative design']

    def _suggest_further_reading(self, topics: List[str]) -> List[str]:
        """Suggest further reading."""
        return [f"{topic} in architecture" for topic in topics[:3]]

    def _extract_application_examples(self, content: str) -> List[str]:
        """Extract application examples."""
        return ['Design application examples not detailed']

    def _create_sourcing_guide(self, content: str) -> List[str]:
        """Create sourcing guide."""
        return ['Sourcing information not available']

    def _extract_sustainability_focus(self, content: str) -> str:
        """Extract sustainability focus."""
        return 'Sustainability focus not detailed'

    def _extract_cost_analysis(self, content: str) -> str:
        """Extract cost considerations."""
        return 'Cost analysis not provided'

    def _create_specification_summary(self, materials: List[str], content: str) -> str:
        """Create specification summary."""
        return 'Specification details not available'

    def _create_project_header(self, project_data: Dict[str, Any]) -> Dict[str, str]:
        """Create project header."""
        return {
            'project_name': project_data.get('project_name', 'Project Name'),
            'architect_name': project_data.get('architect_name', 'Architect'),
            'location': project_data.get('location', 'Location'),
            'year': str(project_data.get('year', '')),
            'project_type': 'Architecture',
            'main_image': ''
        }

    def _format_project_description(self, content: str) -> str:
        """Format project description."""
        return content[:500] + '...' if len(content) > 500 else content

    def _extract_design_concept(self, content: str) -> str:
        """Extract design concept."""
        paragraphs = content.split('\n\n')
        return paragraphs[0] if paragraphs else 'Design concept not detailed'

    def _analyze_spatial_organization(self, content: str) -> str:
        """Analyze spatial organization."""
        keywords = ['space', 'spatial', 'organization', 'layout', 'circulation']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Spatial organization not detailed'

    def _create_material_palette(self, project_data: Dict[str, Any], content: str) -> Dict[str, Any]:
        """Create material palette."""
        materials = self._extract_materials_mentioned(content)
        return {
            'primary_materials': materials[:3],
            'material_descriptions': {mat: f"{mat} usage" for mat in materials[:3]},
            'material_applications': {mat: [f"{mat} application"] for mat in materials[:3]},
            'sustainability_notes': {mat: f"{mat} sustainability" for mat in materials[:3]}
        }

    def _extract_environmental_strategy(self, content: str) -> str:
        """Extract environmental strategy."""
        keywords = ['environmental', 'climate', 'passive', 'energy', 'sustainable']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Environmental strategy not detailed'

    def _analyze_cultural_context(self, content: str) -> str:
        """Analyze cultural context."""
        keywords = ['cultural', 'culture', 'tradition', 'heritage', 'local']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Cultural context not detailed'

    def _highlight_technical_aspects(self, content: str) -> str:
        """Highlight technical innovation."""
        keywords = ['technical', 'technology', 'innovation', 'advanced', 'system']
        sentences = content.split('.')
        for sentence in sentences:
            if any(keyword in sentence.lower() for keyword in keywords):
                return sentence.strip()
        return 'Technical aspects not highlighted'

    def _format_project_credits(self, project_data: Dict[str, Any]) -> Dict[str, str]:
        """Format project credits."""
        return {
            'architect': project_data.get('architect_name', 'Architect'),
            'client': 'Client not specified',
            'contractor': 'Contractor not specified'
        }

    def _create_project_specifications(self, project_data: Dict[str, Any]) -> Dict[str, str]:
        """Create project specifications."""
        return {
            'site_area': 'Not specified',
            'built_area': 'Not specified',
            'building_height': 'Not specified',
            'number_of_floors': 'Not specified',
            'construction_year': str(project_data.get('year', 'Not specified')),
            'construction_cost': 'Not specified'
        }

    def _extract_material_description(self, material: str, content: str) -> str:
        """Extract material description."""
        return f"{material} description not available"

    def _extract_material_properties(self, material: str, content: str) -> str:
        """Extract material properties."""
        return f"{material} properties not detailed"

    def _extract_material_applications(self, material: str, content: str) -> List[str]:
        """Extract material applications."""
        return [f"{material} application"]

    def _extract_design_considerations(self, material: str, content: str) -> str:
        """Extract design considerations."""
        return f"{material} design considerations not specified"

    def _extract_cost_range(self, material: str, content: str) -> str:
        """Extract cost range."""
        return f"{material} cost not specified"

    def _extract_sustainability_profile(self, material: str, content: str) -> str:
        """Extract sustainability profile."""
        return f"{material} sustainability profile not available"
