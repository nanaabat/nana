"""Configuration management for ESI backend."""

from __future__ import annotations

import os
from pathlib import Path
from typing import List

from dotenv import load_dotenv
from pydantic import BaseModel

# Load environment variables from .env file
env_file = Path(__file__).parent.parent / '.env'
load_dotenv(env_file)


class AppConfig(BaseModel):
    """Application configuration."""
    
    # API Configuration
    perplexity_api_key: str
    perplexity_api_base: str = 'https://api.perplexity.ai'
    request_timeout_seconds: int = 60
    
    # Server Configuration
    app_host: str = '127.0.0.1'
    app_port: int = 8001
    
    # CORS Configuration
    allow_origins: List[str]
    
    # Feature Flags
    enable_archdaily_formatting: bool = True
    enable_image_insights: bool = True
    enable_material_research: bool = True


def load_config() -> AppConfig:
    """Load configuration from environment variables."""
    
    # Default CORS origins
    origins_str = os.getenv('ALLOW_ORIGINS', 'http://localhost:5173,http://localhost:3000')
    allow_origins = [origin.strip() for origin in origins_str.split(',')]
    
    return AppConfig(
        perplexity_api_key=os.getenv('PERPLEXITY_API_KEY', ''),
        perplexity_api_base=os.getenv('PERPLEXITY_API_BASE', 'https://api.perplexity.ai'),
        request_timeout_seconds=int(os.getenv('REQUEST_TIMEOUT_SECONDS', '60')),
        app_host=os.getenv('APP_HOST', '127.0.0.1'),
        app_port=int(os.getenv('APP_PORT', '8001')),
        allow_origins=allow_origins,
        enable_archdaily_formatting=os.getenv('ENABLE_ARCHDAILY_FORMATTING', 'true').lower() == 'true',
        enable_image_insights=os.getenv('ENABLE_IMAGE_INSIGHTS', 'true').lower() == 'true',
        enable_material_research=os.getenv('ENABLE_MATERIAL_RESEARCH', 'true').lower() == 'true',
    )
