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
    locked = site.get('/get-help')
    # A page of our own with a password box, not the browser popup that Brave and in-app browsers never show.
    assert locked.status_code == 401 and 'www-authenticate' not in locked.headers
    assert 'name="password"' in locked.text and 'value="/get-help"' in locked.text and 'Leave quickly' in locked.text
    api = site.get('/api/catalog')
    assert api.status_code == 401 and api.json()['detail'].startswith('This Reclaim test site needs a password')
    assert site.get('/api/health').status_code == 200
    assert site.get('/favicon.ico').status_code in (200, 404)  # open, so the password page can show the logo


def test_wrong_password_shows_the_page_again_with_an_error(site, monkeypatch):
    monkeypatch.setenv('RECLAIM_ACCESS_PASSWORD', 'garden-bloom-42')
    reply = site.post('/unlock', data={'password': 'wrong', 'next': '/get-help'}, follow_redirects=False)
    assert reply.status_code == 401 and 'didn’t work' in reply.text and 'aria-invalid="true"' in reply.text
    assert 'set-cookie' not in reply.headers
    assert site.get('/').status_code == 401


def test_right_password_opens_the_site_and_remembers_the_browser(site, monkeypatch):
    monkeypatch.setenv('RECLAIM_ACCESS_PASSWORD', 'garden-bloom-42')
    reply = site.post('/unlock', data={'password': 'garden-bloom-42', 'next': '/get-help'}, follow_redirects=False)
    assert reply.status_code == 303 and reply.headers['location'] == '/get-help'
    cookie = reply.headers['set-cookie']
    assert 'HttpOnly' in cookie and 'SameSite=lax' in cookie and 'Max-Age=2592000' in cookie
    assert 'garden-bloom-42' not in cookie  # the cookie never holds the password itself
    assert site.get('/get-help').status_code == 200
    assert site.get('/api/catalog').status_code == 200
    # Changing the password signs everyone out.
    monkeypatch.setenv('RECLAIM_ACCESS_PASSWORD', 'a-new-password')
    assert site.get('/get-help').status_code == 401


def test_unlock_only_returns_to_pages_on_this_site(site, monkeypatch):
    monkeypatch.setenv('RECLAIM_ACCESS_PASSWORD', 'garden-bloom-42')
    for bad in ('https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)'):
        reply = site.post('/unlock', data={'password': 'garden-bloom-42', 'next': bad}, follow_redirects=False)
        assert reply.headers['location'] == '/', bad


def test_basic_auth_still_works_for_scripts(site, monkeypatch):
    monkeypatch.setenv('RECLAIM_ACCESS_PASSWORD', 'garden-bloom-42')
    assert site.get('/', headers=basic('wrong')).status_code == 401
    assert site.get('/', headers={'Authorization': 'Basic not-base64!!'}).status_code == 401
    assert site.get('/', headers=basic('garden-bloom-42')).status_code == 200
    assert site.get('/api/catalog', headers=basic('garden-bloom-42', user='')).status_code == 200
