/**
 * Shared TypeScript types for ESI design system
 */

export interface DesignSearchRequest {
  query: string;
  context?: string;
  enable_archdaily_format?: boolean;
  include_materials?: boolean;
  include_images?: boolean;
}

export interface ArticleGenerationRequest {
  query: string;
  context?: string;
  images?: string[];
  user_preferences?: Record<string, any>;
}

export interface MaterialAnalysisRequest {
  materials: string[];
  project_context?: string;
}

export interface ImageAnalysisRequest {
  image_url: string;
}

export interface ArchDailyArticle {
  metadata: ArticleMetadata;
  header: ArticleHeader;
  introduction: ArticleIntroduction;
  main_content: ArticleContent;
  design_analysis: DesignAnalysis;
  technical_details: TechnicalDetails;
  images: ImageGallery;
  project_information: ProjectInformation;
  sources_and_credits: SourcesAndCredits;
  related_content: RelatedContent;
  reading_stats: ReadingStats;
}

export interface ArticleMetadata {
  title: string;
  publication_date: string;
  author: string;
  category: string;
  tags: string[];
  location: string;
  project_year: string;
  article_type: string;
}

export interface ArticleHeader {
  headline: string;
  subheading: string;
  hero_image_caption: string;
}

export interface ArticleIntroduction {
  text: string;
  word_count: number;
  style: string;
}

export interface ArticleContent {
  sections: ArticleSection[];
  total_word_count: number;
  reading_flow: string;
}

export interface ArticleSection {
  heading: string;
  content: string;
  word_count: number;
  style: string;
}

export interface DesignAnalysis {
  title: string;
  analysis: {
    design_principles: string[];
    spatial_concepts: string[];
    material_strategy: string;
    contextual_response: string;
    innovation_highlights: string[];
  };
  key_insights: string[];
}

export interface TechnicalDetails {
  construction_method: string;
  structural_system: string;
  building_systems: string;
  sustainability_features: string;
  performance_metrics: string;
}

export interface ImageGallery {
  images: ArticleImage[];
  layout_style: string;
  total_count: number;
}

export interface ArticleImage {
  url: string;
  caption: string;
  alt_text: string;
  credit: string;
  category: string;
  order: number;
}

export interface ProjectInformation {
  project_type: string;
  scale: string;
  program: string;
  site_characteristics: string;
  client_requirements: string;
  design_constraints: string;
  timeline: string;
}

export interface SourcesAndCredits {
  sources: Source[];
  source_count: number;
  credibility_score: string;
}

export interface Source {
  title: string;
  url: string;
  publisher: string;
  type: string;
  credibility: string;
}

export interface RelatedContent {
  related_topics: string[];
  suggested_searches: string[];
  similar_projects: string[];
  further_reading: string[];
}

export interface ReadingStats {
  word_count: number;
  reading_time_minutes: number;
  complexity_level: string;
  target_audience: string;
}

export interface MaterialSpotlight {
  title: string;
  introduction: string;
  material_profiles: MaterialProfile[];
  application_examples: string[];
  sourcing_guide: string[];
  sustainability_focus: string;
  cost_considerations: string;
  specification_sheets: string;
}

export interface MaterialProfile {
  name: string;
  description: string;
  key_properties: string;
  typical_applications: string[];
  design_considerations: string;
  cost_range: string;
  sustainability_profile: string;
}

export interface ProjectFeature {
  project_header: ProjectHeader;
  project_description: string;
  design_concept: string;
  spatial_organization: string;
  material_palette: MaterialPalette;
  environmental_strategy: string;
  cultural_context: string;
  technical_innovation: string;
  project_credits: ProjectCredits;
  specifications: ProjectSpecifications;
}

export interface ProjectHeader {
  project_name: string;
  architect_name: string;
  location: string;
  year: string;
  project_type: string;
  main_image: string;
}

export interface MaterialPalette {
  primary_materials: string[];
  material_descriptions: Record<string, string>;
  material_applications: Record<string, string[]>;
  sustainability_notes: Record<string, string>;
}

export interface ProjectCredits {
  architect: string;
  client: string;
  contractor: string;
  structural_engineer?: string;
  mechanical_engineer?: string;
  landscape_architect?: string;
  interior_designer?: string;
  photographer?: string;
}

export interface ProjectSpecifications {
  site_area: string;
  built_area: string;
  building_height: string;
  number_of_floors: string;
  construction_year: string;
  construction_cost?: string;
}

export interface StreamEvent {
  type: 'stream_start' | 'content_token' | 'final' | 'stream_complete' | 'error';
  token?: string;
  citations?: Source[];
  images?: string[];
  message?: string;
  details?: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  features: Record<string, boolean>;
}

export interface ServiceStatus {
  service: string;
  version: string;
  status: string;
  features: Record<string, boolean>;
  configuration: Record<string, any>;
}

// Design context types
export type DesignContext = 
  | 'structure' 
  | 'materials' 
  | 'site' 
  | 'sustainability' 
  | 'landscape'
  | 'interior'
  | 'facade'
  | 'systems';

export type ProjectType = 
  | 'residential'
  | 'commercial' 
  | 'cultural'
  | 'educational'
  | 'healthcare'
  | 'hospitality'
  | 'infrastructure'
  | 'mixed-use';

export type ProjectScale = 'small' | 'medium' | 'large';

export type SourceType = 
  | 'architectural_media'
  | 'design_media'
  | 'academic'
  | 'professional_firm'
  | 'general';

export type CredibilityLevel = 'very_high' | 'high' | 'medium' | 'low' | 'unknown';

export type ImageCategory = 
  | 'exterior'
  | 'interior'
  | 'detail'
  | 'plan'
  | 'context'
  | 'general';

export type ComplexityLevel = 'accessible' | 'intermediate' | 'advanced';

// API response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T = any> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

// Search and analysis types
export interface DesignInsight {
  key_concepts: string[];
  materials: string[];
  techniques: string[];
  environmental_considerations: string;
}

export interface MaterialInsight {
  name: string;
  specifications: string;
  applications: string[];
  suppliers: MaterialSupplier[];
  sustainability: string;
  cost_range: string;
}

export interface MaterialSupplier {
  name: string;
  url: string;
  contact?: string;
  specialty?: string;
}

export interface ImageInsight {
  project_name?: string;
  architect_name?: string;
  location?: string;
  year?: string;
  design_concept: string;
  materials_used: string[];
  spatial_analysis: string;
  environmental_strategy: string;
  cultural_context: string;
  sources: Source[];
  editorial_analysis?: {
    design_approach: string;
    spatial_qualities: string;
    material_strategy: string;
    contextual_response: string;
  };
  project_details?: {
    type: string;
    scale: string;
    completion_status: string;
  };
}

// Frontend component types
export interface SearchState {
  query: string;
  context: DesignContext | '';
  isLoading: boolean;
  hasResults: boolean;
  error?: string;
}

export interface ArticleDisplayState {
  article?: ArchDailyArticle;
  isVisible: boolean;
  isLoading: boolean;
  error?: string;
}

export interface ImagePanelState {
  images: string[];
  selectedImageIndex: number;
  columns: number;
  contextOptions: ContextOption[];
  activeContext?: string;
}

export interface ContextOption {
  id: string;
  icon: string;
  tooltip: string;
}

// Configuration types
export interface ESIConfig {
  api: {
    base_url: string;
    timeout: number;
  };
  features: {
    archdaily_formatting: boolean;
    material_analysis: boolean;
    image_insights: boolean;
    streaming: boolean;
  };
  ui: {
    default_context: DesignContext;
    max_images: number;
    article_auto_generate: boolean;
  };
}
