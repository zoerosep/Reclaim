import { ExternalLink, InfoHeader } from './InfoPages.jsx';
import './search-tips.css';

// "Search Tips" page. Copy approved by the team in the "Reclaim search tips page (draft copy)" doc.
// Facts were checked against the sources listed at the bottom of the page on December 16, 2026.
// Like the other information pages, it sends nothing anywhere.

const SECTIONS = [
  { id: 'before-you-search', number: '01', navLabel: 'Before you search', eyebrow: 'Care first', title: 'Before you search' },
  { id: 'safesearch', number: '02', navLabel: 'Why Google blocks some searches', eyebrow: 'Google SafeSearch', title: 'Why Google sometimes blocks your search' },
  { id: 'better-results', number: '03', navLabel: 'Better results', eyebrow: 'Search methods', title: 'Getting better results' },
  { id: 'face-search', number: '04', navLabel: 'Searching by face', eyebrow: 'Face search', title: 'Searching by face' },
  { id: 'keep-a-record', number: '05', navLabel: 'Keep a record', eyebrow: 'Documentation', title: 'Keep a record as you go' },
  { id: 'when-you-find-something', number: '06', navLabel: 'When you find something', eyebrow: 'Next steps', title: 'When you find something' },
  { id: 'leaving-quickly', number: '07', navLabel: 'Leaving quickly', eyebrow: 'Your safety', title: 'Leaving quickly' },
];

const SOURCES = [
  { label: 'Google Search Help: Filter explicit results using SafeSearch', url: 'https://support.google.com/websearch/answer/510?hl=en', context: 'Filter, Blur and Off, and who can lock SafeSearch.' },
  { label: 'Google Search Help: SafeSearch is locked or keeps changing', url: 'https://support.google.com/websearch/answer/9448272', context: 'Why the setting changes, and the lock icon.' },
  { label: 'Google Search Help: Remove personal sexual images from Google Search', url: 'https://support.google.com/websearch/answer/16854698?hl=en', context: 'The removal request steps and “Results about you”.' },
  { label: 'Revenge Porn Helpline: How to reverse search an image', url: 'https://revengepornhelpline.org.uk/information-and-advice/step-by-step-guides/how-to-reverse-search-an-image', context: 'Taking care while you search, and asking a trusted friend.' },
  { label: 'WomensLaw.org: Abuse using technology', url: 'https://www.womenslaw.org/about-abuse/abuse-using-technology/ways-survivors-use-and-abusers-misuse-technology/abuse-13', context: 'Screenshots of the results and of each site.' },
  { label: 'StopNCII.org', url: 'https://stopncii.org/', context: 'Who can use it, and how the fingerprint works.' },
  { label: 'Take It Down (NCMEC)', url: 'https://takeitdown.ncmec.org/', context: 'Who can use it, and how the fingerprint works.' },
  { label: 'CNN Business (via ABC17): Anyone can use this powerful facial-recognition tool', url: 'https://abc17news.com/?p=517601', context: 'PimEyes free previews and paid plans.' },
  { label: 'GOV.UK Design System: Exit this page', url: 'https://design-system.service.gov.uk/components/exit-this-page/', context: 'The Leave quickly button and the Shift shortcut.' },
];

function TipSection({ section, children }) {
  return <section className="panel help-section tips-section" id={section.id} aria-labelledby={`${section.id}-heading`} data-scroll-reveal>
    <div className="help-section-head">
      <span className="help-section-number" aria-hidden="true">{section.number}</span>
      <div>
        <p className="section-kicker purple">{section.eyebrow}</p>
        <h2 id={`${section.id}-heading`}>{section.title}</h2>
      </div>
    </div>
    <div className="tips-body">{children}</div>
  </section>;
}

function TipCard({ title, children }) {
  return <li className="tip-card">
    <h3>{title}</h3>
    {children}
  </li>;
}

export default function SearchTipsPage({ onNavigate }) {
  const go = path => event => onNavigate?.(event, path);
  const [before, safesearch, better, face, record, found, leaving] = SECTIONS;

  return <div className="info-page help-page tips-page">
    <InfoHeader title="Search safely, search smarter" subtitle="Looking for your own images online is hard, and you shouldn’t have to do it alone or without help. These tips can help you find more, protect yourself while you look, and keep a record you can use later. Take what helps and leave the rest." />

    <nav className="help-quick-links tips-quick-links" aria-label="Choose a search tip" data-scroll-reveal>
      {SECTIONS.map(section => <a key={section.id} href={`#${section.id}`} className="help-quick-link">
        <span className="help-quick-number">{section.number}</span>
        <span>{section.navLabel}</span>
        <span className="help-quick-arrow" aria-hidden="true">↓</span>
      </a>)}
    </nav>

    <div className="help-sections">
      <TipSection section={before}>
        <ul className="tip-grid">
          <TipCard title="Go at your own pace"><p>Searching for your own images can be very distressing. Take breaks, set a time limit, and stop whenever you need to.</p></TipCard>
          <TipCard title="You don’t have to do this yourself"><p>A trusted friend, family member or advocate can search for you and tell you only what you need to know.</p></TipCard>
          <TipCard title="Have the originals ready"><p>Searches work best with your own copies of the images, at their original size.</p></TipCard>
          <TipCard title="Protect your privacy while you look"><p>If someone else uses or checks your device, search in a private or incognito window so the searches aren’t saved in your history. Settings you change there, like SafeSearch, may reset when you close the window.</p></TipCard>
          <TipCard title="You can leave this site at any moment"><p>Use the “Leave quickly” button at the top of every page, or press Shift three times. (See <a href="#leaving-quickly">Leaving quickly</a> below.)</p></TipCard>
        </ul>
      </TipSection>

      <TipSection section={safesearch}>
        <p>Google has a setting called SafeSearch, and it decides what you see when a search finds explicit images. It has three levels:</p>
        <ul className="tip-levels">
          <li><strong>Filter</strong><span>Blocks all explicit results. Google uses this automatically when it thinks you might be under 18.</span></li>
          <li><strong>Blur</strong><span>Blurs explicit images, though explicit text and links can still show. This is the usual setting if Filter doesn’t apply.</span></li>
          <li><strong>Off</strong><span>Shows all results, including explicit ones.</span></li>
        </ul>
        <div className="tip-columns">
          <div className="tip-block">
            <h3>Why it seems to change from one search to the next</h3>
            <ul>
              <li>It depends on whether you’re signed in, which account you’re using, and what age Google thinks you are.</li>
              <li>Someone else may control it. Parents, schools, workplaces, some public Wi-Fi networks and some security software can lock SafeSearch on.</li>
              <li>Some browser settings, extensions or links force a setting. For example, a web address containing <code>safe=active</code> turns filtering on.</li>
              <li>If you aren’t signed in, clearing your cookies or closing a private window can reset it.</li>
            </ul>
          </div>
          <div className="tip-block">
            <h3>To change it</h3>
            <ol>
              <li>Sign in to your Google account. This saves your choice across your devices.</li>
              <li>Go to <ExternalLink href="https://www.google.com/safesearch">google.com/safesearch</ExternalLink>.</li>
              <li>Choose <strong>Off</strong>. If you see a lock icon, someone else controls the setting on this device or network. Try another device or network you control.</li>
            </ol>
          </div>
        </div>
        <p className="tip-aside">SafeSearch only affects Google. Other search engines have their own settings.</p>
      </TipSection>

      <TipSection section={better}>
        <ul className="tip-grid">
          <TipCard title="Search several pieces, not just one"><p>Try different crops of the same image, and other photos too, even if each one only shows part of the picture. Every search can turn up different places, and together they give you a fuller picture of where an image has spread.</p></TipCard>
          <TipCard title="Use more than one search engine"><p>An image can show up on one search engine and not another. Reclaim links to Google Lens, Yandex Images and TinEye from the app’s <a href="/#self-search" onClick={go('/#self-search')}>“Search the wider internet yourself”</a> panel.</p></TipCard>
          <TipCard title="Search for words, too"><p>Try any usernames, captions, file names or page titles that appeared with the image, and your own name together with the names of sites where you’ve found it before.</p></TipCard>
          <TipCard title="Check again later"><p>Images can be posted again after they’ve been removed. Set yourself a reminder to repeat your searches every few weeks, if you feel able to.</p></TipCard>
        </ul>
      </TipSection>

      <TipSection section={face}>
        <p>PimEyes searches the internet for a face rather than a whole picture. It can find images that ordinary search engines miss, including ones where the background, hairstyle or angle is different.</p>
        <ul className="tip-grid tip-grid-three">
          <TipCard title="Use a photo of your own face"><p>A cropped or partial face can still work. Searching several different photos of yourself, even incomplete ones, gives the fullest results.</p></TipCard>
          <TipCard title="The free search is often enough"><p>It shows small, blurred previews and the name of the website where each match was found. That’s often enough to go to that site, find the image and report it. Full-size images and direct links to each page need a paid plan, which starts at about $30 a month and renews automatically until you cancel.</p></TipCard>
          <TipCard title="You can remove yourself from PimEyes’ results"><p>Its opt-out is free but asks for a photo of your face and a scan of your ID. It hides you from PimEyes’ own search; it doesn’t remove images from the sites where they’re posted. If you plan to use PimEyes to find images, search first, then decide whether to opt out.</p></TipCard>
        </ul>
      </TipSection>

      <TipSection section={record}>
        <p>A clear record makes reporting easier, whether to a website, the police or a court. Pages can disappear quickly, so record what you find as soon as you find it.</p>
        <ul className="tip-list">
          <li><strong>Screenshot the search results,</strong> then visit each site whenever possible and screenshot the page where the image appears.</li>
          <li><strong>Show the web address and the date</strong> in each screenshot if you can, for example with the address bar and your device’s clock visible.</li>
          <li><strong>Save the details:</strong> the exact web address, the date and time you saw it, and any username, caption or comments that go with it.</li>
          <li><strong>Add each place to your <a href="/#evidence-workspace" onClick={go('/#evidence-workspace')}>Reclaim vault</a>.</strong> Choose “Add a record by hand” to save the web address, the date, your notes and your screenshots. When you’re ready to report, the reporting guide lets you copy these details straight into a platform’s form.</li>
          <li><strong>Keep your screenshots somewhere private.</strong> Screenshots you add to a record are included in Reclaim’s downloaded backup, which is protected with a passphrase. Copies left in your photos or downloads folder are not protected.</li>
          <li><strong>Don’t contact or reply to the person who posted it.</strong> If you want to take action against them, speak to an advocate, a lawyer or the police <strong><em>first</em></strong>.</li>
        </ul>
        <p className="tip-callout" role="note">If you were under 18 in the image, record the web address and report it to <ExternalLink href="https://report.cybertip.org/">NCMEC’s CyberTipline</ExternalLink>.</p>
      </TipSection>

      <TipSection section={found}>
        <p>You don’t have to act on everything right away. Save your record first, then choose what to do next when you’re ready.</p>
        <div className="tip-block">
          <h3>Report it to the website</h3>
          <p>Reclaim’s <a href="/#evidence-workspace" onClick={go('/#evidence-workspace')}>reporting guides</a> take you step by step through reporting on Reddit, X, Snapchat and OnlyFans, and help you fill in the details you’ve saved in your vault. Most sites have their own report form, usually linked from the image or post itself.</p>
        </div>
        <div className="tip-block">
          <h3>Ask Google to remove it from search results</h3>
          <p>If the image shows up in Google Search, you can ask Google to stop showing it:</p>
          <ol>
            <li>Sign in to your Google account.</li>
            <li>Click the image in Google Images, open the menu with three dots, and choose to remove the result.</li>
            <li>Say that it’s a sexual image of you, then answer the questions. You can add more images to the same request.</li>
            <li>Choose whether Google should also remove copies that appear later and filter similar results when people search your name.</li>
            <li>Follow your request on Google’s “Results about you” page. Google will also email you when it decides.</li>
          </ol>
          <p>This removes the image from Google’s search results, not from the website itself, so report it to the site too.</p>
        </div>
        <div className="tip-block">
          <h3>Stop it being shared on other platforms</h3>
          <div className="resource-grid">
            <article className="resource-card">
              <span className="resource-tag">If you were 18 or older in the image</span>
              <h4>StopNCII.org</h4>
              <p>It makes a digital fingerprint of your image on your device and shares only that fingerprint with partner platforms, which look for matches and remove them. Your image is never uploaded. It only covers the platforms on its partners list, so keep reporting elsewhere.</p>
              <ExternalLink href="https://stopncii.org/" className="resource-link" aria-label="Visit resource: StopNCII.org">Visit resource</ExternalLink>
            </article>
            <article className="resource-card">
              <span className="resource-tag">If you were under 18 in the image, even if you’re an adult now</span>
              <h4>Take It Down</h4>
              <p>From the National Center for Missing &amp; Exploited Children (NCMEC). It works the same way: your image stays on your device, and only its fingerprint is shared.</p>
              <ExternalLink href="https://takeitdown.ncmec.org/" className="resource-link" aria-label="Visit resource: Take It Down">Visit resource</ExternalLink>
            </article>
          </div>
          <p>Both tools need the image on your device to make the fingerprint. A cropped or edited copy counts as a different image, so make a fingerprint of each version you have.</p>
        </div>
        <div className="tip-block">
          <h3>Talk to someone</h3>
          <p>You don’t have to work through this by yourself. See our <a href="/get-help" onClick={go('/get-help')}>Get help</a> page for support lines, legal help and advocates.</p>
        </div>
      </TipSection>

      <TipSection section={leaving}>
        <p>If you need to leave Reclaim fast, use the <strong>Leave quickly</strong> button at the top of every page. It hides this page straight away and opens a neutral website in its place.</p>
        <p>On a keyboard, you can also press <strong>Shift three times</strong> (within 5 seconds) to do the same thing.</p>
        <div className="tip-block">
          <h3>What this button can’t do</h3>
          <ul>
            <li>It doesn’t erase your browser history. Someone checking your history could still see that you visited Reclaim. Use a private or incognito window, or clear your history afterward.</li>
            <li>It doesn’t delete your Reclaim vault. Your saved records stay in this browser until you delete them. If someone else uses this device, think about downloading a protected backup and then clearing the vault.</li>
            <li>Downloads, screenshots and notifications aren’t hidden. They can still be seen on your device, and some networks, like school or work Wi-Fi, can log the sites you visit.</li>
          </ul>
        </div>
      </TipSection>

      <section className="panel source-section" aria-labelledby="tips-sources-title" data-scroll-reveal>
        <p className="section-kicker steel">Research & reading</p>
        <h2 id="tips-sources-title">Sources</h2>
        <ol className="source-list">{SOURCES.map(source => <li key={source.url}>
          <ExternalLink href={source.url}>{source.label}</ExternalLink>
          <span className="source-context">{source.context}</span>
        </li>)}</ol>
      </section>
    </div>

    <section className="support-note" aria-label="Important support information">
      <h2>Need help with immediate safety?</h2>
      <p>If you are in immediate physical danger in the U.S., call 911. If you are in emotional crisis, call or text 988. Resources on this page are external and may have different confidentiality rules. Reclaim is not a crisis service, law firm, or law-enforcement agency.</p>
    </section>
  </div>;
}
