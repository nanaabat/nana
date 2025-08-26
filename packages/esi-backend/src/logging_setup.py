"""Logging configuration for ESI backend."""

import logging
import sys
from typing import Dict, Any


def configure_logging(level: str = 'INFO') -> None:
    """Configure logging with emojis and structured format."""
    
    class EmojiFormatter(logging.Formatter):
        """Custom formatter that adds emojis to log messages."""
        
        EMOJI_MAP = {
            'DEBUG': '🔍',
            'INFO': '📝',
            'WARNING': '⚠️',
            'ERROR': '❌',
            'CRITICAL': '🚨',
        }
        
        def format(self, record: logging.LogRecord) -> str:
            # Add emoji prefix if not already present
            message = record.getMessage()
            if not any(emoji in message for emoji in self.EMOJI_MAP.values()):
                emoji = self.EMOJI_MAP.get(record.levelname, '📝')
                record.msg = f'{emoji} {record.msg}'
            
            return super().format(record)
    
    # Configure root logger
    logging.basicConfig(
        level=getattr(logging, level.upper()),
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        handlers=[
            logging.StreamHandler(sys.stdout)
        ]
    )
    
    # Apply emoji formatter to all handlers
    formatter = EmojiFormatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')
    for handler in logging.root.handlers:
        handler.setFormatter(formatter)
    
    # Set specific loggers
    logging.getLogger('uvicorn.access').setLevel(logging.WARNING)
    logging.getLogger('httpx').setLevel(logging.WARNING)
