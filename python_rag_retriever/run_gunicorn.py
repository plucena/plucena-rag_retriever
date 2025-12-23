#!/usr/bin/env python3
"""
Custom gunicorn runner with extended timeout for Gemini API calls
"""
import sys
from gunicorn.app.wsgiapp import run

if __name__ == '__main__':
    # Set default arguments with extended timeout
    sys.argv = [
        'gunicorn',
        '--bind', '0.0.0.0:5000',
        '--reuse-port',
        '--reload',
        '--timeout', '300',  # 5 minutes for Gemini API calls
        'main:app'
    ]
    run()
