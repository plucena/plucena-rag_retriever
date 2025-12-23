#!/bin/bash
exec gunicorn --config gunicorn.conf.py main:app
