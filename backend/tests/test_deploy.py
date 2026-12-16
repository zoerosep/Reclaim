"""Deployment behaviour: serving the built website and the optional access password."""
import base64

import pytest
from fastapi.testclient import TestClient

from backend.app.main import app


@pytest.fixture
def site(tmp_path, monkeypatch):
    dist = tmp_path / 'dist'
    (dist / 'assets').mkdir(parents=True)
    (dist / 'index.html').write_text('<!doctype html><title>Reclaim</title><div id="root"></div>')
    (dist / 'assets' / 'app.js').write_text('console.log("app")')
    (tmp_path / 'secret.txt').write_text('outside the site')
    monkeypatch.setenv('RECLAIM_FRONTEND_DIST', str(dist))
    monkeypatch.setenv('RECLAIM_DB_PATH', str(tmp_path / 'catalog.sqlite3'))
    with TestClient(app) as client:
        yield client


def basic(password, user='tester'):
    return {'Authorization': 'Basic ' + base64.b64encode(f'{user}:{password}'.encode()).decode()}


def test_pages_and_files_are_served_from_the_build(site):
    for path in ('/', '/why-it-matters', '/get-help', '/search-tips', '/some/old-link'):
        reply = site.get(path)
        assert reply.status_code == 200 and '<div id="root">' in reply.text, path
    assert site.get('/assets/app.js').text == 'console.log("app")'
    assert site.get('/api/health').json()['status'] == 'demo'


def test_api_typos_and_paths_outside_the_build_are_not_served(site):
    assert site.get('/api/no-such-endpoint').status_code == 404
    reply = site.get('/../secret.txt')
    assert 'outside the site' not in reply.text
    reply = site.get('/assets/%2e%2e/%2e%2e/secret.txt')
    assert 'outside the site' not in reply.text


def test_no_build_means_no_website_route(tmp_path, monkeypatch):
    monkeypatch.setenv('RECLAIM_FRONTEND_DIST', str(tmp_path / 'missing'))
    monkeypatch.setenv('RECLAIM_DB_PATH', str(tmp_path / 'catalog.sqlite3'))
    with TestClient(app) as client:
        assert client.get('/').status_code == 404
        assert client.get('/api/health').status_code == 200


def test_password_locks_everything_except_the_health_check(site, monkeypatch):
    monkeypatch.setenv('RECLAIM_ACCESS_PASSWORD', 'garden-bloom-42')
    locked = site.get('/')
    assert locked.status_code == 401 and 'Basic' in locked.headers['www-authenticate']
    assert site.get('/api/catalog').status_code == 401
    assert site.get('/', headers=basic('wrong')).status_code == 401
    assert site.get('/', headers={'Authorization': 'Basic not-base64!!'}).status_code == 401
    assert site.get('/', headers=basic('garden-bloom-42')).status_code == 200
    assert site.get('/api/catalog', headers=basic('garden-bloom-42', user='')).status_code == 200
    assert site.get('/api/health').status_code == 200
