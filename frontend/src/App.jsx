import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import EvidenceWorkspace from './EvidenceWorkspace.jsx';
import SearchSource from './SearchSource.jsx';
import SelfSearch from './SelfSearch.jsx';
import ImageDetails from './ImageDetails.jsx';
import { WhyItMattersPage, GetHelpPage, NotFoundPage } from './InfoPages.jsx';
import SearchTipsPage from './SearchTipsPage.jsx';
import { EXIT_URL, SHIFT_PRESSES_TO_LEAVE, createShiftCounter, leaveNow } from './lib/quickExit';
import reclaimLogo from './assets/reclaim-logo.png';
import ThemeToggle from './ThemeToggle.jsx';
import './steps.css';

const FALLBACK_DEMOS = [
  { id: 'garden-original', label: 'Garden original', demo_url: '/samples/garden-original.png' },
  { id: 'coast-original', label: 'Coast original', demo_url: '/samples/coast-original.png' },
  { id: 'shapes-original', label: 'Shapes original', demo_url: '/samples/shapes-original.png' },
];

function currentRoute() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/why-it-matters') return 'why';
  if (path === '/get-help') return 'help';
  if (path === '/search-tips') return 'tips';
  if (path === '/' || path === '/index.html') return 'app';
  return 'notfound';
}

// The first-visit "Leave quickly" tip only remembers that it was dismissed.
const LEAVE_TIP_KEY = 'reclaim-leave-tip-dismissed';
function leaveTipDismissed() {
  try { return localStorage.getItem(LEAVE_TIP_KEY) === '1'; } catch { return false; }
}

// Scrolls to the part of the page named in a #link and moves keyboard focus to its heading.
function showHashTarget(hash) {
  if (!hash || hash === '#') return false;
  let id;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return false; }
  const target = document.getElementById(id);
  if (!target) return false;
  target.scrollIntoView({ block: 'start', behavior: 'instant' });
  const heading = target.matches('h1, h2, h3') ? target : target.querySelector('h2, h3');
  const focusTarget = heading || target;
  if (!focusTarget.matches('a, button, input, select, textarea, [tabindex]')) focusTarget.tabIndex = -1;
  focusTarget.focus({ preventScroll: true });
  return true;
}

function App() {
  const [page, setPage] = useState(currentRoute);
  const pendingHashRef = useRef('');
  const [showLeaveTip, setShowLeaveTip] = useState(() => !leaveTipDismissed());
  const [exitAnnouncement, setExitAnnouncement] = useState('');
  const mainRef = useRef(null);
  const savedEvidenceHeadingRef = useRef(null);
  const previousPageRef = useRef(page);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [backToTopFocused, setBackToTopFocused] = useState(false);
  const pastScrollThresholdRef = useRef(false);

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main?.animate || !window.IntersectionObserver) return;
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionPreference.matches) return;
    const revealed = new WeakSet();
    const animations = new Map();
    let stopped = false;
    const observer = new IntersectionObserver(entries => {
      if (stopped) return;
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting || revealed.has(target)) return;
        revealed.add(target);
        observer.unobserve(target);
        if (target.contains(document.activeElement)) return;
        const animation = target.animate(
          [{ transform: 'translateY(8px)', opacity: 0.96 }, { transform: 'translateY(0)', opacity: 1 }],
          { duration: 1200, easing: 'ease-in-out' },
        );
        animations.set(target, animation);
        animation.onfinish = () => animations.delete(target);
      });
    });
    function revealWithoutMotion(target) {
      if (!target || !main.contains(target)) return;
      revealed.add(target);
      observer.unobserve(target);
      animations.get(target)?.cancel();
      animations.delete(target);
    }
    function onCardFocus(event) {
      revealWithoutMotion(event.target.closest('[data-scroll-reveal]'));
    }
    function skipAnchorReveal(hash) {
      if (!hash) return;
      let id;
      try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
      const destination = document.getElementById(id);
      revealWithoutMotion(destination?.closest('[data-scroll-reveal]'));
    }
    function onAnchorClick(event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[href^="#"]');
      if (link) skipAnchorReveal(link.hash);
    }
    function onHashChange() {
      skipAnchorReveal(window.location.hash);
    }
    function stopReveals() {
      stopped = true;
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
      animations.clear();
    }
    function onMotionPreferenceChange(event) {
      if (event.matches) stopReveals();
    }
    onHashChange();
    main.querySelectorAll('[data-scroll-reveal]').forEach(card => {
      if (card.contains(document.activeElement)) revealed.add(card);
      else if (!revealed.has(card)) observer.observe(card);
    });
    main.addEventListener('focusin', onCardFocus);
    main.addEventListener('click', onAnchorClick);
    window.addEventListener('hashchange', onHashChange);
    motionPreference.addEventListener('change', onMotionPreferenceChange);
    return () => {
      stopReveals();
      main.removeEventListener('focusin', onCardFocus);
      main.removeEventListener('click', onAnchorClick);
      window.removeEventListener('hashchange', onHashChange);
      motionPreference.removeEventListener('change', onMotionPreferenceChange);
    };
  }, [page]);

  useEffect(() => {
    function updateBackToTop() {
      const pastThreshold = window.scrollY >= 400;
      if (pastThreshold === pastScrollThresholdRef.current) return;
      pastScrollThresholdRef.current = pastThreshold;
      setShowBackToTop(pastThreshold);
    }
    updateBackToTop();
    window.addEventListener('scroll', updateBackToTop, { passive: true });
    window.addEventListener('pageshow', updateBackToTop);
    return () => {
      window.removeEventListener('scroll', updateBackToTop);
      window.removeEventListener('pageshow', updateBackToTop);
    };
  }, [page]);

  function backToTop() {
    const heading = mainRef.current?.querySelector('h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  useEffect(() => {
    if (previousPageRef.current === page) return;
    previousPageRef.current = page;
    const hash = pendingHashRef.current;
    pendingHashRef.current = '';
    if (hash && showHashTarget(hash)) return;
    const heading = mainRef.current?.querySelector('h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, [page]);

  // Opening a page at a #link (for example /#self-search from Search Tips) after it first draws.
  useEffect(() => {
    if (!window.location.hash) return;
    const frame = window.requestAnimationFrame(() => {
      const hash = window.location.hash;
      let id;
      try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
      document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // "Leave quickly" keyboard shortcut: Shift three times within 5 seconds (see lib/quickExit.js).
  useEffect(() => {
    const onKeyUp = createShiftCounter({
      onProgress: count => {
        const left = SHIFT_PRESSES_TO_LEAVE - count;
        setExitAnnouncement(`Shift, press ${left} more time${left === 1 ? '' : 's'} to leave quickly.`);
      },
      onTimeout: () => setExitAnnouncement('Leave quickly shortcut reset.'),
      onComplete: () => { setExitAnnouncement('Leaving now.'); leaveNow(); },
    });
    document.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('keyup', onKeyUp);
      onKeyUp.reset();
    };
  }, []);

  function leaveQuickly(event) {
    // Always leave in this tab, even on a Ctrl- or Cmd-click, so Reclaim does not stay open.
    event.preventDefault();
    leaveNow();
  }

  function dismissLeaveTip() {
    try { localStorage.setItem(LEAVE_TIP_KEY, '1'); } catch { /* storage unavailable: hidden for this visit only */ }
    setShowLeaveTip(false);
    mainRef.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    const onPopState = () => setPage(currentRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.title = page === 'why' ? 'About | Reclaim'
      : page === 'help' ? 'Get help | Reclaim'
      : page === 'tips' ? 'Search Tips | Reclaim'
      : page === 'notfound' ? 'Page not found | Reclaim'
      : 'Reclaim | Discovery lab';
  }, [page]);

  // Moves between the app's pages without reloading. A destination can end in a #link
  // (for example '/#self-search'), which scrolls to that part of the new page.
  function navigate(event, destination) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const [path, fragment] = destination.split('#');
    const hash = fragment ? `#${fragment}` : '';
    if (window.location.pathname + window.location.hash !== path + hash) window.history.pushState({}, '', path + hash);
    const nextPage = currentRoute();
    if (nextPage === page) {
      if (!hash || !showHashTarget(hash)) window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    pendingHashRef.current = hash;
    setPage(nextPage);
    if (!hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  const [health, setHealth] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [methods, setMethods] = useState(['sha256']);
  const [methodNotice, setMethodNotice] = useState('');
  const [phashScope, setPhashScope] = useState('exploratory');
  const [source, setSource] = useState('local'); // 'local' sample library or 'unsplash' test photos
  const [category, setCategory] = useState('portrait');
  const [analysis, setAnalysis] = useState(null); // image-processor report for the searched image
  const [results, setResults] = useState(null);
  const [queryLabel, setQueryLabel] = useState('');
  const [selectedResult, setSelectedResult] = useState(null);
  // Counts requests to open the "add a record by hand" form in the vault.
  const [addByHandRequest, setAddByHandRequest] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef(null);

  useEffect(() => {
    let active = true;
    async function start() {
      try {
        const [status, references] = await Promise.all([
          fetch('/api/health', { cache: 'no-store' }),
          fetch('/api/catalog', { cache: 'no-store' }),
        ]);
        if (!status.ok || !references.ok) throw new Error('The Python API is not available. Start the backend in VS Code first.');
        if (active) {
          const rows = await references.json();
          setHealth(await status.json());
          setCatalog(rows);
          if (!rows.length) setError('The sample image library is empty. Stop the Python backend, run "python -m backend.scripts.seed_demo" from the project folder, then start it again.');
        }
      } catch {
        if (active) setError('Python backend not connected. Check that Uvicorn is running on localhost:8000 and that you seeded the demo catalog.');
      }
    }
    start();
    return () => { active = false; };
  }, []);

  function toggleMethod(method) {
    setResults(null);
    setMethodNotice('');
    if (methods.length === 1 && methods.includes(method)) {
      window.requestAnimationFrame(() => setMethodNotice('At least one matching method must remain selected.'));
    }
    setMethods(current => current.includes(method)
      ? (current.length === 1 ? current : current.filter(value => value !== method))
      : [...current, method]);
  }

  async function runSearch(file, label) {
    if (!file || loading) return;
    if (file.size > 8 * 1024 * 1024) {
      const message = 'Choose a demo image smaller than 8 MB.';
      if (error === message) flushSync(() => setError(''));
      setError(message); return;
    }
    setError(''); setLoading(true); setResults(null); setSelectedResult(null); setAnalysis(null);
    try {
      const upload = {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file, // image data is sent to the LOCAL Python backend, not a public search site
        cache: 'no-store',
      };
      const searchUrl = useUnsplash
        ? `/api/search/unsplash?${new URLSearchParams({ category, phash_scope: phashScope })}`
        : `/api/search?${new URLSearchParams({ methods: methods.join(','), phash_scope: phashScope })}`;
      // The search and the image-processor report run side by side. A problem
      // with the report never hides the search results.
      const [response, report] = await Promise.all([
        fetch(searchUrl, upload),
        fetch('/api/analyze', upload).then(reply => (reply.ok ? reply.json() : { status: 'failed' })).catch(() => ({ status: 'failed' })),
      ]);
      if (!response.ok) {
        const details = await response.json().catch(() => null);
        throw new Error(details?.detail || `Search failed with HTTP ${response.status}`);
      }
      setResults(await response.json());
      setAnalysis(report);
      setQueryLabel(label);
    } catch (err) {
      setError(err.message || 'The search could not finish.');
    } finally {
      setLoading(false);
    }
  }

  async function runDemo(demo) {
    setError('');
    try {
      const response = await fetch(demo.demo_url);
      if (!response.ok) throw new Error('Demo sample not found.');
      const file = await response.blob();
      await runSearch(file, `Demo image: ${demo.label}`);
    } catch (err) {
      setError(err.message || 'Demo image could not load.');
    }
  }

  async function onChoose(event) {
    const file = event.target.files?.[0];
    event.target.value = ''; // no query file retained in the file input
    if (file) await runSearch(file, 'Local file selected');
  }

  const demos = catalog.filter(c => FALLBACK_DEMOS.some(d => d.id === c.id));

  // Unsplash test photos are compared by visual similarity (pHash) only.
  const useUnsplash = source === 'unsplash' && Boolean(health?.unsplash?.available);
  const cannotSearch = loading || !health || (!useUnsplash && !catalog.length);
  const fromUnsplash = results?.source === 'unsplash';

  const methodSummary = useUnsplash ? 'Similar images'
    : methods.includes('phash')
    ? (methods.includes('sha256') ? 'Exact + similar images' : 'Similar images')
    : 'Exact files';

  return (
    <div className="site">
      <a className="skip-link" href="#main-content" onClick={() => mainRef.current?.focus({ preventScroll: true })}>Skip to main content</a>
      <header className="nav">
        {/* Hidden until it gets keyboard focus, like "Skip to main content" (GOV.UK's secondary exit link). */}
        <a className="skip-link" href={EXIT_URL} rel="noreferrer" onClick={leaveQuickly}>Leave quickly</a>
        <a
          className="brand brand-link"
          href="/"
          onClick={event => navigate(event, '/')}
          aria-label="Reclaim home"
        >
          <img className="brand-logo" src={reclaimLogo} alt="RECLAIM" />
        </a>

        <span className="nav-wordmark">Reclaim</span>

        <a className="leave-quickly" href={EXIT_URL} rel="noreferrer" onClick={leaveQuickly}>Leave quickly</a>
        <span className="visually-hidden" role="status">{exitAnnouncement}</span>

        <div className="nav-row">
          <ThemeToggle />
          <nav className="nav-links" aria-label="Main navigation">
            <a href="/" aria-current={page === 'app' ? 'page' : undefined} onClick={event => navigate(event, '/')}>App</a>
            <a href="/why-it-matters" aria-current={page === 'why' ? 'page' : undefined} onClick={event => navigate(event, '/why-it-matters')}>About</a>
            <a href="/get-help" aria-current={page === 'help' ? 'page' : undefined} onClick={event => navigate(event, '/get-help')}>Get help</a>
            <a href="/search-tips" aria-current={page === 'tips' ? 'page' : undefined} onClick={event => navigate(event, '/search-tips')}>Search Tips</a>
          </nav>
        </div>
      </header>
      {showLeaveTip && (
        <aside className="leave-tip" aria-label="Leave quickly tip">
          <p>Need to leave fast? Press the <strong>Leave quickly</strong> button, or press Shift three times. It won’t clear your browser history.</p>
          <button type="button" className="quiet-button compact" onClick={dismissLeaveTip}>Got it</button>
        </aside>
      )}
      <main id="main-content" className={page === 'app' ? 'app-page' : undefined} ref={mainRef} tabIndex={-1}>
        {page === 'why' ? <WhyItMattersPage onNavigate={navigate} /> : page === 'help' ? <GetHelpPage /> : page === 'tips' ? <SearchTipsPage onNavigate={navigate} /> : page === 'notfound' ? <NotFoundPage onNavigate={navigate} /> : (
          <>
        <section className="hero" aria-labelledby="page-title" data-scroll-reveal>
  <h1 id="page-title">Our Mission:</h1>

  <p className="lead">
    Helping survivors regain control of their digital lives with privacy, support, and the freedom to choose what happens next.
  </p>
  <ol className="steps-strip" aria-label="How Reclaim works, in four steps">
    <li><span className="steps-number" aria-hidden="true">1</span><strong>Search</strong><span>Start with an image</span></li>
    <li><span className="steps-number" aria-hidden="true">2</span><strong>Review</strong><span>Look at possible matches</span></li>
    <li><span className="steps-number" aria-hidden="true">3</span><strong>Save</strong><span>Keep evidence on your device</span></li>
    <li><span className="steps-number" aria-hidden="true">4</span><strong>Report</strong><span>Follow each platform's steps</span></li>
  </ol>
</section>
        <div className="working-layout" data-scroll-reveal>
          <section className="panel controls-panel" aria-labelledby="search-heading">
            <div className="panel-head">
              <div>
                <p className="section-kicker">Discover</p>
                <h2 id="search-heading">Start with an image</h2>
              </div>
            </div>

            <SearchSource
              health={health} disabled={loading}
              source={source} onSourceChange={value => { setSource(value); setResults(null); setAnalysis(null); }}
              category={category} onCategoryChange={value => { setCategory(value); setResults(null); setAnalysis(null); }}
            />

            <div className="demo-row">
              {(demos.length ? demos : FALLBACK_DEMOS).map(demo => (
                <button className="demo-option" key={demo.id} aria-label={demo.label} onClick={() => runDemo(demo)} disabled={cannotSearch}>
                  <img src={demo.demo_url} alt="" />
                  <span>{demo.label.split(' ')[0]}</span>
                </button>
              ))}
            </div>
            <input hidden ref={picker} type="file" accept="image/png,image/jpeg,image/webp" onChange={onChoose} />
            <button className="upload" onClick={() => picker.current?.click()} disabled={cannotSearch}>
              <span className="upload-icon" aria-hidden="true">+</span>
              <span><strong>Choose a test image</strong></span>
            </button>

            <details className="method-details">
              <summary><span>Matching options</span><small>{methodSummary}</small></summary>
              <div className="methods" role="group" aria-label="Matching methods" aria-describedby="matching-method-instruction">
                <span id="matching-method-instruction" hidden>At least one matching method must remain selected.</span>
                <label className="method">
                  <input type="checkbox" checked={methods.includes('sha256')} onChange={() => toggleMethod('sha256')} />
                  <span><strong>Exact files</strong><small>Look for identical files (SHA-256).</small></span>
                </label>
                <label className="method">
                  <input type="checkbox" checked={methods.includes('phash')} onChange={() => toggleMethod('phash')} />
                  <span><strong>Similar images</strong><small>Find some resized or compressed copies (pHash).</small></span>
                </label>
              </div>
              <span role="status" style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap', border: 0 }}>{methodNotice}</span>
              {(methods.includes('phash') || useUnsplash) && (
                <div className="phash-settings">
                  <label htmlFor="phash-scope">How broad should the comparison be?</label>
                  <select id="phash-scope" value={phashScope} onChange={event => { setPhashScope(event.target.value); setResults(null); }}>
                    <option value="close">Closer matches</option>
                    <option value="exploratory">Include less certain candidates</option>
                  </select>
                  <small>Broader comparisons may also show unrelated pictures. Every result needs review.</small>
                </div>
              )}
            </details>

            {error && <div className="error" role="alert">{error}</div>}
          </section>

          <section className="panel results-panel" aria-labelledby="results-heading">
            <div className="panel-head">
              <div>
                <p className="section-kicker purple">Review</p>
                <h2 id="results-heading">Possible matches</h2>
              </div>
            </div>
            {loading ? (
              <div className="empty" role="status"><div className="loading-ring" /><h3>Comparing images…</h3></div>
            ) : !results ? (
              <div className="empty"><div className="empty-glyph" aria-hidden="true">◎</div><h3>Your results will appear here</h3><p>Choose an image to start.</p></div>
            ) : (
              <>
                <div className="summary" role="status">
                  <div><h3>{results.results.length} possible match{results.results.length === 1 ? '' : 'es'}</h3><p>{queryLabel} • {fromUnsplash ? `Compared with ${results.checked_references} Unsplash test photo${results.checked_references === 1 ? '' : 's'} (${results.category})` : 'Local demo results only'}</p></div>
                </div>
                <ImageDetails analysis={analysis} />
                {results.results.length ? (
                  <div className="result-list">
                    {results.results.map((item, index) => (
                      <article className="result" key={item.id}>
                        <div className="result-thumb"><img src={item.thumbnail_url || item.demo_url} alt="" /></div>
                        <div className="result-body">
                          <span className={`verdict ${item.exact ? 'exact' : item.phash_tier === 'exploratory' ? 'low' : 'possible'}`}>
                            {item.exact ? 'Exact file' : item.phash_tier === 'close' ? 'Close visual match' : 'Possible visual match'}
                          </span>
                          <h3>{item.label}</h3>
                          <details className="match-details"><summary>Match details</summary>
                            <p>Methods: {item.matching_methods.join(', ')}</p>
                            {item.phash_distance != null && <p>pHash distance: {item.phash_distance} of 64</p>}
                            {item.openclip_cosine != null && <p>Embedding similarity: {item.openclip_cosine}</p>}
                            <p>Reference type: {item.kind}</p>
                            {item.source === 'unsplash' && /^https:\/\/unsplash\.com\//.test(item.source_url || '') && (
                              <p>Found at: <a href={item.source_url} target="_blank" rel="noopener noreferrer">Unsplash photo page <span aria-hidden="true">↗</span></a></p>
                            )}
                          </details>
                          <button className="save-result-button" aria-label={`Save to vault: result ${index + 1}`} onClick={() => {
                            setSelectedResult(item);
                            window.requestAnimationFrame(() => {
                              document.getElementById('evidence-workspace')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
                              savedEvidenceHeadingRef.current?.focus({ preventScroll: true });
                            });
                          }}>Save to vault <span aria-hidden="true">↓</span></button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  fromUnsplash
                    ? <div className="empty small"><h3>No matches among these Unsplash photos</h3><p>A match only appears when your image is one of the top photos for that category.</p></div>
                    : <div className="empty small"><h3>No matches in this demo collection</h3><p>That doesn't mean the image isn't somewhere else.</p></div>
                )}
                <p className="results-bottom">{fromUnsplash
                  ? 'These are possible matches in a small Unsplash test collection, not confirmed findings on the internet.'
                  : 'These are possible matches in a sample library, not confirmed findings on the internet.'}</p>
              </>
            )}
          </section>
        </div>

        <SelfSearch onNavigate={navigate} onAddByHand={() => { setSelectedResult(null); setAddByHandRequest(count => count + 1); }} />

        <EvidenceWorkspace selectedResult={selectedResult} queryLabel={queryLabel} clearSelection={() => setSelectedResult(null)} savedEvidenceHeadingRef={savedEvidenceHeadingRef} addByHandRequest={addByHandRequest} />
          </>
        )}
      </main>
      <div className="back-to-top-placement" hidden={!showBackToTop && !backToTopFocused}>
        <button type="button" className="back-to-top" onClick={backToTop} onFocus={() => setBackToTopFocused(true)} onBlur={() => setBackToTopFocused(false)}>
          <span className="back-to-top-label">Back to top</span> <span aria-hidden="true">↑</span>
        </button>
      </div>
      <footer><span>Reclaim / GDI Hackathon 2026</span><span>Demonstration using safe sample images</span></footer>
    </div>
  );
}

export default App;
