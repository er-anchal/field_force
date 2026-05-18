#!/usr/bin/env bash
# Render.com build script — runs before starting the web service
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate
python seed_v2.py
