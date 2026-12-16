import { useId } from 'react';

// Separate, informational pages. No uploaded files or search results are sent from these pages.
// Support organizations were checked on November 11, 2026.
// About page facts and sources were checked against each source on December 16, 2026.
// Each fact names its source by id; the mission text cites them too.
const SOURCES = [
  {
    id: 1,
    label: 'Umbach, Henry & Beard (2025), Prevalence and Impacts of Image-Based Sexual Abuse Victimization: A Multinational Study',
    detail: 'Survey of more than 16,000 adults in 10 countries, including the U.S.',
    url: 'https://arxiv.org/abs/2503.04988',
  },
  {
    id: 2,
    label: 'Security Hero, 2023 State of Deepfakes',
    detail: 'Analysis of 95,820 deepfake videos found online.',
    url: 'https://www.securityhero.io/state-of-deepfakes/',
  },
  {
    id: 3,
    label: 'Henry, Powell & Flynn (2017), Not Just “Revenge Pornography”: Australians’ Experiences of Image-Based Abuse',
    detail: 'National survey of 4,274 people aged 16 to 49.',
    url: 'https://www.1800respect.org.au/sites/default/files/2020-08/revenge_pornography_report_2017.pdf',
  },
  {
    id: 4,
    label: 'Cyber Civil Rights Initiative, End Revenge Porn survey statistics',
    detail: 'Online survey from 2012 to 2013: 1,606 people who chose to take part, 361 of them victims.',
    url: 'https://www.endrevengeporn.org/main_2013/wp-content/uploads/2014/12/RPStatistics.pdf',
  },
  {
    id: 5,
    label: 'SWGfL, Record surge in intimate image abuse reports to the Revenge Porn Helpline (2024 annual report)',
    detail: 'The UK’s helpline for adults affected by intimate image abuse.',
    url: 'https://swgfl.org.uk/magazine/record-surge-in-intimate-image-abuse-reports-to-the-revenge-porn-helpline/',
  },
  {
    id: 6,
    label: 'SWGfL, Revenge Porn Helpline handles record number of cases in 2025',
    detail: 'The helpline’s 2025 annual report.',
    url: 'https://swgfl.org.uk/magazine/revenge-porn-helpline-handles-record-number-of-cases-in-2025/',
  },
  {
    id: 7,
    label: 'National Center for Missing & Exploited Children (2026), New sextortion data: over 100 reports received daily in 2025',
    detail: 'Reports to NCMEC about children and teens.',
    url: 'https://us.missingkids.org/blog/2026/ncmec-releases-new-sextortion-data-2025',
  },
  {
    id: 8,
    label: '“That Experience Still Haunts Me to This Day”: A Multi-Country Survey of AI-Image Based Sexual Abuse Victimization, International Journal of Human-Computer Interaction (2026)',
    detail: 'Survey of 7,230 adults in Australia, the UK and the U.S., July to August 2024.',
    url: 'https://research.google/pubs/that-experience-still-haunts-me-to-this-day-a-multi-country-survey-of-ai-image-based-sexual-abuse-victimization/',
  },
  {
    id: 9,
    label: 'Federal Trade Commission (May 2026), FTC begins enforcing the Take It Down Act',
    detail: 'The U.S. law’s 48-hour removal rule for platforms.',
    url: 'https://www.ftc.gov/news-events/news/press-releases/2026/05/ftc-begins-enforcing-take-it-down-act',
  },
  {
    id: 10,
    label: 'Eaton & McGlynn (2020), The psychology of nonconsensual porn: Understanding and addressing a growing form of sexual violence, Policy Insights from the Behavioral and Brain Sciences',
    detail: 'Peer-reviewed review of the psychology research on nonconsensual porn.',
    url: 'https://doi.org/10.1177/2372732220941534',
  },
];

const FACT_GROUPS = [
  {
    id: 'who',
    title: 'Who it affects',
    facts: [
      { label: 'In the U.S.', value: '24%', source: 1, text: 'of U.S. adults have had intimate images taken, made, stolen, shared or threatened without their consent. Across 10 countries, it’s more than 1 in 5.' },
      { label: 'Higher risk', value: '2×', source: 1, text: 'LGBTQ+ adults and adults under 35 were about twice as likely to experience it.' },
      { label: 'Deepfakes', value: '99%', source: 2, text: 'of people targeted in deepfake porn are women. Porn makes up 98% of all deepfake videos online.' },
    ],
  },
  {
    id: 'harm',
    title: 'What it does to people',
    facts: [
      { label: 'Like other sexual abuse', value: 'Lifelong', source: 10, lead: true, text: 'Researchers class image-based sexual abuse as sexual abuse, with many of the same devastating, recurring and lifelong effects as other forms.' },
      { label: 'Threats alone', value: '80%', source: 3, text: 'of people threatened with having their images shared reported distress at the level of moderate to severe depression or anxiety.' },
      { label: 'Suicidal thoughts', value: '51%', source: 4, text: 'of victims in a U.S. survey had suicidal thoughts because of the abuse. 93% reported significant emotional distress.' },
      { label: 'It comes back', value: '61,213', source: 5, text: 'images from past cases that the UK’s Revenge Porn Helpline was still reporting for removal in 2024, 260% more than in 2023.' },
    ],
  },
  {
    id: 'growth',
    title: 'How fast it’s growing',
    facts: [
      { label: 'Record demand', value: '25,000', source: 6, text: 'Nearly this many reports reached the UK’s Revenge Porn Helpline in 2025, its busiest year since it opened in 2015.' },
      { label: 'Children and teens', value: '137 a day', source: 7, text: 'reports of financial sextortion of children and teens reached NCMEC in 2025: more than 50,000 in all, up from over 36,000 in 2024.' },
      { label: 'AI-generated', value: '7%', source: 8, text: 'of adults surveyed in the U.S., UK and Australia in 2024 had been targeted with AI-generated intimate images.' },
    ],
  },
];

// Sources the mission text cites, so the list can say so.
const MISSION_SOURCES = [1, 4, 5, 9, 10];
const factsCiting = id => FACT_GROUPS.flatMap(group => group.facts).filter(fact => fact.source === id).map(fact => fact.value);

/**
 * Fact text with its source number. The last word and the number never split across
 * lines, so the number can't end up alone on a line of its own.
 */
function FactText({ text, source }) {
  const at = text.lastIndexOf(' ');
  return <>{text.slice(0, at + 1)}<span className="nowrap">{text.slice(at + 1)}<Cite id={source} /></span></>;
}

/** A numbered link to a source in the list at the bottom of the page. */
function Cite({ id }) {
  return <sup className="cite"><a href={`#source-${id}`} aria-label={`Source ${id}`}>{id}</a></sup>;
}

const HELP_GROUPS = [
  {
    id: 'emotional-support',
    navLabel: 'Emotional support',
    number: '01',
    eyebrow: 'Care & connection',
    title: 'Emotional and therapeutic support',
    summary: 'Talk with someone, find compassionate guidance, or make a plan for the next hour.',
    resources: [
      { name: 'RAINN National Sexual Assault Hotline', detail: 'Free, confidential support for survivors of sexual violence, 24/7. Call 800-656-4673 or use online chat.', url: 'https://rainn.org/help-and-healing', tag: '24/7 · U.S.' },
      { name: 'CCRI Image Abuse Helpline', detail: 'Support and referrals specific to image-based sexual abuse. Call 844-878-2274.', url: 'https://cybercivilrights.org/ccri-crisis-helpline/', tag: '24/7 · U.S.' },
      { name: '988 Suicide & Crisis Lifeline', detail: 'For immediate emotional distress or crisis. Call or text 988, or chat online.', url: 'https://988lifeline.org/', tag: '24/7 · U.S.' },
      { name: 'Find a trauma-informed therapist', detail: 'RAINN’s guide to finding licensed, trauma-informed mental health care and local survivor-support referrals.', url: 'https://rainn.org/mental-health-therapy-support-after-sexual-violence/how-to-find-a-trauma-informed-therapist/', tag: 'Therapy guide' },
      { name: 'FindTreatment.gov', detail: 'A confidential U.S. treatment locator for mental health care and related services, including nearby programs.', url: 'https://www.findtreatment.gov/', tag: 'Find care near you' },
      { name: 'VictimConnect Resource Center', detail: 'Confidential support and referrals for people affected by crime. Call or text 855-484-2846.', url: 'https://victimconnect.org/', tag: 'Support & referrals' },
      { name: 'Digital Identity Foundation — Aster Ellis Fund', detail: 'Free, individualized support for adults experiencing image-based sexual abuse, sexual deepfakes, or sextortion, including image-removal assistance and referrals.', url: 'https://www.thedigitalidentityfoundation.org/get-support', tag: 'Image-based abuse' },
      { name: 'National Human Trafficking Hotline', detail: '24/7 trafficking-related support and service referrals. Call 1-888-373-7888 or text 233733. Confidentiality exceptions apply.', url: 'https://humantraffickinghotline.org/', tag: 'Trafficking support' },
    ],
  },
  {
    id: 'evidence',
    navLabel: 'Evidence & victim services',
    number: '02',
    eyebrow: 'Documentation & victim services',
    title: 'Evidence and crime-victim assistance',
    summary: 'Explore what information to keep and find advocates who can explain reporting options.',
    resources: [
      { name: 'CCRI Safety Center', detail: 'Practical guidance on documenting and preserving online evidence, including URLs, dates and screenshots.', url: 'https://cybercivilrights.org/ccri-safety-center/', tag: 'Evidence guidance' },
      { name: 'Office for Victims of Crime directory', detail: 'Find local victim-service organizations by location, victimization type and available services.', url: 'https://ovc.ojp.gov/directory-crime-victim-services/search', tag: 'Find local help' },
      { name: 'National Crime Victim Law Institute', detail: 'A searchable database of crime-victim support, rights information, advocacy and referrals.', url: 'https://ncvli.org/victim-resources-database/', tag: 'Victim rights' },
      { name: 'RAINN: Medical and forensic care', detail: 'Information about trauma-informed sexual-assault medical services, including Sexual Assault Nurse Examiners (SANEs) where relevant.', url: 'https://rainn.org/where-to-find-medical-care-after-sexual-assault/', tag: 'Medical / forensic care' },
      { name: 'FBI Tips', detail: 'Official federal tip portal. For an emergency or immediate danger, contact local emergency services instead.', url: 'https://tips.fbi.gov/', tag: 'Reporting option' },
      { name: 'NNEDV Safety Net', detail: 'Technology safety, privacy, documentation, and safety-planning guidance for survivors of domestic violence, stalking, sexual assault, and trafficking. Educational resource, not a crisis hotline.', url: 'https://www.techsafety.org/', tag: 'Digital safety' },
    ],
  },
  {
    id: 'removal',
    navLabel: 'Content removal',
    number: '03',
    eyebrow: 'Content removal',
    title: 'Tools to help limit the spread',
    summary: 'Each service has a different role and eligibility requirements.',
    resources: [
      { name: 'StopNCII.org', detail: 'Free on-device hashing tool for adults whose intimate images were made when they were 18 or older. Works with participating platforms.', url: 'https://stopncii.org/', tag: 'Images taken at 18+' },
      { name: 'Take It Down by NCMEC', detail: 'Hash-based service for intimate images taken when the person was under 18. The image remains on your device.', url: 'https://takeitdown.ncmec.org/', tag: 'Images taken under 18' },
      { name: 'FTC: Report a platform', detail: 'Report covered platforms that fail to provide a removal process or do not act within 48 hours of a valid request.', url: 'https://www.takeitdown.ftc.gov/', tag: 'U.S. · Platform complaints' },
      { name: 'NCMEC CyberTipline', detail: 'Report suspected online child sexual exploitation to the National Center for Missing & Exploited Children.', url: 'https://report.cybertip.org/', tag: 'Child protection' },
    ],
  },
  {
    id: 'legal',
    navLabel: 'Legal assistance',
    number: '04',
    eyebrow: 'Rights & advocacy',
    title: 'Legal information and assistance',
    summary: 'Find legal guidance for your location and learn about your rights and options.',
    resources: [
      { name: 'LawHelp.org', detail: 'State-by-state legal aid directories and plain-language legal information; eligibility varies.', url: 'https://www.lawhelp.org/', tag: 'Find legal aid' },
      { name: 'Legal Services Corporation', detail: 'Locate organizations providing civil legal aid for eligible people with low incomes.', url: 'https://www.lsc.gov/about-lsc/what-legal-aid/i-need-legal-help', tag: 'Civil legal aid' },
      { name: 'FTC: Know your removal rights', detail: 'Consumer guidance on the TAKE IT DOWN Act, removal requests, and what to do if a platform does not comply.', url: 'https://consumer.ftc.gov/consumer-alerts/2026/09/was-your-intimate-image-shared-online-without-your-consent-heres-what-do', tag: 'U.S. federal guidance' },
      { name: 'National Crime Victim Law Institute', detail: 'Information and referrals connected to legal rights for victims of crime.', url: 'https://ncvli.org/', tag: 'Rights & referrals' },
      { name: 'Cyber Civil Rights Legal Project', detail: 'Pro bono legal assistance for qualifying cases involving nonconsensual intimate imagery. Eligibility restrictions apply, including restrictions involving minors and certain sextortion cases.', url: 'https://cyberrightsproject.com/', tag: 'Legal assistance' },
      { name: 'ALIGHT — Mobilizing Justice', detail: 'Connects eligible human trafficking survivors with pro bono legal assistance for issues including online privacy, family law, identity theft, criminal records, and other legal needs. Geographic and intake requirements apply.', url: 'https://alightnet.org/get-help/', tag: 'Survivor legal support' },
      { name: 'The Joseph Project', detail: 'Connects human trafficking survivors with pro bono legal assistance through an intake and referral process. Eligibility is assessed individually, and representation is not guaranteed.', url: 'https://www.josephproject.com/advocate', tag: 'Trafficking legal aid' },
      { name: 'Freedom Network USA', detail: 'National network of organizations providing legal assistance, advocacy, and support services for human trafficking survivors. Explore its member organizations to find potential legal help; services and eligibility vary.', url: 'https://freedomnetworkusa.org/', tag: 'Trafficking legal resources' },
    ],
  },
  {
    id: 'ai-support',
    navLabel: 'AI support tools',
    number: '05',
    eyebrow: 'Additional guidance & practical tools',
    title: 'AI-Powered Survivor Support',
    summary: 'These optional AI tools offer guidance and practical help. Review their responses carefully and choose what personal information to share. They do not replace professional support or emergency assistance.',
    resources: [
      { name: 'Survivor AI by Chayn', detail: 'Survivor-centered AI tool for drafting personalized takedown request letters for nonconsensual intimate imagery and other harmful online content. Still in development.', url: 'https://tools.chayn.co/', tag: 'AI-Assisted Takedown Requests' },
      { name: 'Ruth by Polaris', detail: 'A trauma-informed AI tool offering digital safety guidance, personalized safety planning, and support resources for people experiencing abuse, exploitation, or online harm.', url: 'https://polaris.meetruth.ai/', tag: 'AI Survivor Support' },
    ],
  },
];

export function ExternalLink({ href, children, className = '', 'aria-label': ariaLabel }) {
  const descriptionId = useId();
  return <><a href={href} target="_blank" rel="noopener noreferrer" className={className} aria-label={ariaLabel} aria-describedby={descriptionId}>{children} <span aria-hidden="true">↗</span></a><span id={descriptionId} hidden>Opens in a new tab.</span></>;
}

export function InfoHeader({ title, subtitle }) {
  return <section className="info-hero" aria-labelledby="info-title" data-scroll-reveal>
    <h1 id="info-title">{title}</h1>
    <p className="info-intro">{subtitle}</p>
  </section>;
}

// Shown for any address that is not one of the app's pages, so people know they are somewhere unexpected.
export function NotFoundPage({ onNavigate }) {
  const go = path => event => onNavigate?.(event, path);
  return <div className="info-page">
    <section className="info-hero" aria-labelledby="info-title">
      <h1 id="info-title">Page not found</h1>
      <p className="info-intro">There is no page at this address. Choose where you would like to go.</p>
      <ul className="not-found-links">
        <li><a href="/" onClick={go('/')}>Open the app</a></li>
        <li><a href="/why-it-matters" onClick={go('/why-it-matters')}>About</a></li>
        <li><a href="/get-help" onClick={go('/get-help')}>Get help</a></li>
        <li><a href="/search-tips" onClick={go('/search-tips')}>Search Tips</a></li>
      </ul>
    </section>
  </div>;
}

export function WhyItMattersPage({ onNavigate }) {
  return <div className="info-page">
    <InfoHeader title="Why Reclaim matters" subtitle="Image-based sexual abuse, often called “revenge porn,” means intimate images taken, made, shared or threatened without consent. It is common, it is devastating, and it is growing." />

    {FACT_GROUPS.map(group => <section className="facts-section" key={group.id} aria-labelledby={`facts-${group.id}`}>
      <h2 className="facts-group-title" id={`facts-${group.id}`}>{group.title}</h2>
      <div className="facts-grid" data-scroll-reveal>
        {group.facts.map(fact => <article className={`fact-card${fact.lead ? ' fact-lead' : ''}`} key={fact.value}>
          <p className="fact-type">{fact.label}</p>
          <p className="fact-figure">{fact.value}</p>
          <p className="fact-description"><FactText text={fact.text} source={fact.source} /></p>
        </article>)}
      </div>
    </section>)}
    <p className="facts-caveat">Each study measured this in its own way, in different places and years, so the figures can’t be compared directly. These facts can be hard to read. If you need support, call or text 988 in the U.S., or see <a href="/get-help" onClick={event => onNavigate?.(event, '/get-help')}>Get help</a>.</p>

    <section className="panel info-mission" aria-labelledby="mission-title" data-scroll-reveal>
      <div className="info-mission-text">
        <p className="section-kicker purple">About / our mission</p>
        <h2 id="mission-title">Finding the images shouldn’t be one more burden.</h2>
        <p>When intimate images are shared without consent, the work of fact-finding, gathering evidence and reporting usually falls to the person who was victimized. They search one engine after another, often running into filters that hide the very results they need. They screenshot and log every page, which creates two risks: the screenshots can be found, seen or shared by someone else, and the evidence ends up scattered across the notes app, different Google Docs, and text or email threads with police, lawyers or friends.</p>
        <p>Survivors fill in a different report form for every site, pulling that evidence together yet again, then start over when the images come back. Every search, and every disjointed step, means facing the abuse again.</p>
        <p>That burden falls on a lot of people. About 24% of U.S. adults have experienced image-based sexual abuse.<Cite id={1} /> Researchers class it as sexual abuse, with many of the same devastating, recurring and lifelong effects,<Cite id={10} /> and half of victims in one U.S. survey had suicidal thoughts.<Cite id={4} /> Images keep resurfacing long after they’re first taken down.<Cite id={5} /> Help often falls short: in a 10-country study, almost a third of people told no one, and people who reported it were more likely to find it unhelpful than helpful.<Cite id={1} /></p>
        <p>The tools that do exist are scattered. Reverse image search, face search, each platform’s report form, Google’s removal requests, StopNCII and Take It Down are all separate, each with its own steps and rules. Since May 2026, U.S. law has required platforms to remove reported images and known copies within 48 hours,<Cite id={9} /> but someone still has to face the daunting task of finding each copy and reporting it. Survivors are left to connect all these pieces themselves.</p>
        <p>Reclaim puts the puzzle together in one private place: several ways to search, one vault for every piece of evidence, including screenshots and images, and step-by-step guides for reporting and removal, with your saved details ready to copy into each form. It is built around privacy and choice. What you choose to keep stays on your own device, and your backup file opens only with your passphrase. You decide what to keep, what to report and who sees it.</p>
        <p>Reclaim was first built as a prototype at a hackathon, and has since been expanded and published. Our goal is to take as much of the searching, documenting and reporting off survivors as we can, so less of their time goes to the abuse and more goes to their lives and recovery.</p>
        <a href="/" onClick={event => onNavigate?.(event, '/')} className="mini-cta">Open the app <span aria-hidden="true">→</span></a>
      </div>
    </section>

    <section className="panel source-section" aria-labelledby="sources-title" data-scroll-reveal>
      <p className="section-kicker steel">Research & reading</p>
      <h2 id="sources-title">Sources</h2>
      <ol className="source-list">{SOURCES.map(source => {
        const facts = factsCiting(source.id);
        return <li id={`source-${source.id}`} key={source.id}>
          <ExternalLink href={source.url}>{source.label}</ExternalLink>
          <span className="source-context">{source.detail}{facts.length ? ` Supports the ${facts.join(' and ')} card${facts.length > 1 ? 's' : ''}.` : ''}{MISSION_SOURCES.includes(source.id) ? ' Cited in the mission.' : ''}</span>
        </li>;
      })}</ol>
    </section>
  </div>;
}

export function GetHelpPage() {
  return <div className="info-page help-page">
    <InfoHeader title="Support when you want it." subtitle="Explore emotional support, evidence guidance, content removal, legal information, or optional AI tools. You choose where to begin." />

    <nav className="help-quick-links" aria-label="Choose a kind of help" data-scroll-reveal>
      {HELP_GROUPS.map(group => <a key={group.id} href={`#${group.id}`} className="help-quick-link">
        <span className="help-quick-number">{group.number}</span>
        <span>{group.navLabel}</span>
        <span className="help-quick-arrow" aria-hidden="true">↓</span>
      </a>)}
    </nav>

    <div className="help-sections">
      {HELP_GROUPS.map(group => <section className="panel help-section" id={group.id} key={group.id} aria-labelledby={`${group.id}-heading`} data-scroll-reveal>
        <div className="help-section-head">
          <span className="help-section-number" aria-hidden="true">{group.number}</span>
          <div>
            <p className="section-kicker purple">{group.eyebrow}</p>
            <h2 id={`${group.id}-heading`}>{group.title}</h2>
            <p>{group.summary}</p>
          </div>
        </div>
        <div className="resource-grid">{group.resources.map(resource => <article className="resource-card" key={resource.name}>
          <span className="resource-tag">{resource.tag}</span>
          <h3>{resource.name}</h3>
          <p>{resource.detail}</p>
          <ExternalLink href={resource.url} className="resource-link" aria-label={`Visit resource: ${resource.name}`}>Visit resource</ExternalLink>
        </article>)}</div>
      </section>)}
    </div>
    <section className="support-note" aria-label="Important support information">
      <h2>Need help with immediate safety?</h2>
      <p>If you are in immediate physical danger in the U.S., call 911. If you are in emotional crisis, call or text 988. Resources on this page are external and may have different confidentiality rules. Reclaim is not a crisis service, law firm, or law-enforcement agency.</p>
    </section>
  </div>;
}
