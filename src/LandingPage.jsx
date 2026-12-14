import { ArrowRight, Car, Home, Leaf, MapPin, ShieldCheck } from 'lucide-react';

const features = [
  { icon: Home, title: 'Modern living spaces', description: 'Thoughtfully planned homes for everyday comfort.' },
  { icon: Leaf, title: 'Green environment', description: 'A calmer community with room to unwind.' },
  { icon: ShieldCheck, title: 'Enhanced security', description: 'A welcoming place designed with peace of mind.' },
  { icon: Car, title: 'Easy connectivity', description: 'Convenient access around Shyampukur, Kolkata.' },
];
const googleMapsUrl = 'https://www.google.com/maps/search/?api=1&query=5%2F1A%2F1%20Shyampukur%20Street%2C%20Kolkata%20700004';
const googleMapsEmbedUrl = 'https://maps.google.com/maps?q=5%2F1A%2F1%20Shyampukur%20Street%2C%20Kolkata%20700004&output=embed';

function BuildingIllustration() {
  return (
    <svg className="building-illustration" viewBox="0 0 760 500" role="img" aria-label="Illustration of a modern apartment building">
      <defs>
        <linearGradient id="buildingFacade" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#d9d4ca" />
        </linearGradient>
        <linearGradient id="buildingWindows" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#8fc7e5" />
          <stop offset="1" stopColor="#315a7d" />
        </linearGradient>
        <pattern id="windowGrid" width="76" height="73" patternUnits="userSpaceOnUse">
          <rect x="14" y="12" width="39" height="43" rx="2" fill="url(#buildingWindows)" stroke="#fffaf0" strokeWidth="5" />
          <path d="M33.5 12v43M14 33.5h39" stroke="#fffaf0" strokeWidth="2" opacity=".8" />
        </pattern>
        <linearGradient id="garden" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#8eb47b" />
          <stop offset="1" stopColor="#416d4b" />
        </linearGradient>
      </defs>
      <circle className="building-sun" cx="77" cy="106" r="37" fill="#fff2bc" />
      <ellipse cx="433" cy="425" rx="319" ry="27" fill="#304e45" opacity=".2" />
      <path d="M112 210h244v205H112z" fill="#e7dfd2" stroke="#c6bdaf" strokeWidth="3" />
      <path d="M103 211l129-70 132 70z" fill="#d4c6b3" stroke="#bcae9c" strokeWidth="4" />
      <path d="M126 226h218v177H126z" fill="url(#windowGrid)" />
      <path d="M298 118h379v290H298z" fill="url(#buildingFacade)" stroke="#c6bdaf" strokeWidth="3" />
      <path d="M285 119l69-48 335 0 62 48z" fill="#d4cbbb" stroke="#bcae9c" strokeWidth="4" />
      <path d="M312 138h350v253H312z" fill="url(#windowGrid)" />
      <path d="M292 205h390M292 293h390M292 378h390" stroke="#f8f3e9" strokeWidth="12" />
      <path d="M302 197h371M302 285h371M302 370h371" stroke="#b9ac9c" strokeWidth="3" />
      <path d="M294 211h392M294 299h392" stroke="#c6bdaf" strokeWidth="4" />
      <path d="M294 216v19m392-19v19M294 304v19m392-19v19" stroke="#847f76" strokeWidth="3" />
      <path d="M441 324h91v84h-91z" fill="#9b7955" />
      <path d="M452 337h69v71h-69z" fill="url(#buildingWindows)" />
      <path d="M0 413h760v87H0z" fill="url(#garden)" />
      <path d="M0 448q160-45 312-8t448-8v68H0z" fill="#739865" />
      <path d="M0 478q201-37 389 0t371-10" fill="none" stroke="#e0c475" strokeWidth="5" opacity=".7" />
      <g fill="#4d7b50">
        <circle cx="92" cy="302" r="52" /><circle cx="51" cy="326" r="38" /><circle cx="145" cy="334" r="42" />
        <circle cx="700" cy="286" r="54" /><circle cx="739" cy="319" r="39" /><circle cx="655" cy="331" r="41" />
      </g>
      <g fill="#755a3c">
        <path d="M78 335h21v78H78z" /><path d="M696 321h20v92h-20z" />
      </g>
      <g fill="#d5aa55">
        <circle cx="558" cy="370" r="5" /><circle cx="575" cy="370" r="5" /><circle cx="592" cy="370" r="5" />
        <circle cx="558" cy="383" r="5" /><circle cx="575" cy="383" r="5" /><circle cx="592" cy="383" r="5" />
      </g>
    </svg>
  );
}

export default function LandingPage() {
  return (
    <main className="landing-page">
      <section className="residency-hero" id="home">
        <div className="hero-copy">
          <p className="hero-script">Welcome to</p>
          <h1>Ghatakbari <em>Residency</em></h1>
          <p className="hero-tagline">A perfect blend of comfort, convenience &amp; community</p>
          <div className="hero-highlights">
            {features.map(({ icon: Icon, title }) => (
              <div className="hero-highlight" key={title}>
                <span><Icon size={20} /></span>
                <strong>{title}</strong>
              </div>
            ))}
          </div>
          <a className="hero-button" href="#about">Discover your dream home <ArrowRight size={18} /></a>
        </div>
        <div className="hero-art" aria-hidden="true"><BuildingIllustration /></div>
      </section>

      <section className="about-section landing-section" id="about">
        <div className="about-copy">
          <p className="section-eyebrow">ABOUT GHATAKBARI RESIDENCY</p>
          <h2>A place where life feels better</h2>
          <p>Discover thoughtfully designed homes in a peaceful, well-connected Kolkata neighbourhood, with a caring community and room to feel at home.</p>
          <a className="text-link" href="#amenities">Explore the community <ArrowRight size={16} /></a>
        </div>
        <div className="community-cards" aria-label="Community highlights">
          <article className="community-card garden-card"><Leaf size={29} /><strong>Green spaces</strong></article>
          <article className="community-card home-card"><Home size={29} /><strong>Comfortable homes</strong></article>
          <article className="community-card play-card"><ShieldCheck size={29} /><strong>A caring community</strong></article>
        </div>
        <aside className="landing-ad-sidebar" aria-label="Google AdSense placeholder">
          <span>ADVERTISEMENT</span>
          <strong>Google AdSense</strong>
          <small>Ad placement placeholder</small>
        </aside>
      </section>

      <section className="amenities-section landing-section" id="amenities">
        <div className="section-heading">
          <p className="section-eyebrow">MADE FOR EVERYDAY LIVING</p>
          <h2>Comforts that bring us together</h2>
        </div>
        <div className="amenity-grid">
          {features.map(({ icon: Icon, title, description }) => (
            <article className="amenity-card" key={title}>
              <span><Icon size={22} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="floor-plan-section landing-section" id="floor-plan">
        <div>
          <p className="section-eyebrow">FLOOR PLAN</p>
          <h2>Space to make your own</h2>
          <p>Explore the residence layout and find a home that fits your needs.</p>
        </div>
        <div className="floor-plan-placeholder" aria-label="Floor plan information placeholder">
          <div className="floor-plan-lines"><span /><span /><span /><span /><span /></div>
          <small>Floor plan details</small>
        </div>
      </section>

      <section className="gallery-section landing-section" id="gallery">
        <div className="section-heading">
          <p className="section-eyebrow">A CLOSER LOOK</p>
          <h2>Life at Ghatakbari</h2>
        </div>
        <div className="gallery-grid">
          <div className="gallery-tile gallery-garden"><span>Landscaped gardens</span></div>
          <div className="gallery-tile gallery-living"><span>Welcoming interiors</span></div>
          <div className="gallery-tile gallery-community"><span>Community spaces</span></div>
        </div>
      </section>

      <section className="location-section landing-section" id="location">
        <span className="location-icon"><MapPin size={24} /></span>
        <div><p className="section-eyebrow">FIND US</p><h2>In the heart of Shyampukur</h2><p>5/1A/1 Shyampukur Street, Kolkata 700004</p></div>
        <a className="text-link" href="#contact">Get in touch <ArrowRight size={16} /></a>
      </section>

      <section className="contact-section" id="contact">
        <p className="section-eyebrow">YOUR NEXT CHAPTER STARTS HERE</p>
        <div className="contact-map">
          <iframe
            title="Ghatakbari Residency on Google Maps"
            src={googleMapsEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        <p>We’d be happy to help you learn more about the community.</p>
        <a className="hero-button" href={googleMapsUrl} target="_blank" rel="noreferrer">Open in Google Maps <ArrowRight size={18} /></a>
      </section>

      <footer className="landing-footer">
        <span>Ghatakbari Residency · Kolkata</span>
        <span>5/1A/1 Shyampukur Street, Kolkata 700004</span>
      </footer>
    </main>
  );
}
