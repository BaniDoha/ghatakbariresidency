import { ArrowRight, Car, Home, Leaf, MapPin, ShieldCheck } from 'lucide-react';

<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2950657061644791"
     crossorigin="anonymous"></script>
     
const features = [
  { icon: Home, title: 'Modern living spaces', description: 'Thoughtfully planned homes for everyday comfort.' },
  { icon: Leaf, title: 'Green environment', description: 'A calmer community with room to unwind.' },
  { icon: ShieldCheck, title: 'Enhanced security', description: 'A welcoming place designed with peace of mind.' },
  { icon: Car, title: 'Easy connectivity', description: 'Convenient access around Shyampukur, Kolkata.' },
];
const googleMapsUrl = 'https://www.google.com/maps/@22.5980401,88.3654166,17z';
const googleMapsEmbedUrl = 'https://www.google.com/maps?q=Ghatak+Bari+Residency&ll=22.5980401,88.3654166&z=17&output=embed';

export default function LandingPage() {
  return (
    <main className="landing-page">
      <div className="welcome-marquee">
        <span className="sr-only">Welcome to Ghatakbari Residency</span>
        <div className="welcome-marquee-track" aria-hidden="true">
          {[0, 1].map((group) => (
            <div className="welcome-marquee-group" key={group}>
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <span key={item}>Welcome to Ghatakbari Residency <b>✦</b></span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section className="residency-hero" id="home">
        <div className="hero-copy">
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
        <div className="hero-art">
          <img className="hero-mascot" src="/ghatak-mascot-laugh.webp" alt="" width="640" height="640" />
          <img className="hero-photo" src="/ghatak-building.jpeg" alt="Front view of Ghatakbari Residency" width="640" height="640" />
        </div>
      </section>

      <section className="about-section landing-section" id="about">
        <div className="about-copy">
          <p className="section-eyebrow">ABOUT GHATAKBARI RESIDENCY</p>
          <h2>A place where life feels better</h2>
          <p>Discover thoughtfully designed homes in a peaceful, well-connected Kolkata neighbourhood, with a caring community and room to feel at home.</p>
          <a className="text-link" href="#gallery">Explore the community <ArrowRight size={16} /></a>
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
        <img className="contact-mascot" src="/ghatak-mascot-laugh.webp" alt="Cheerful Ghatak character holding a briefcase" width="640" height="640" loading="lazy" />
        <div className="contact-map">
          <iframe
            title="Ghatakbari Residency on Google Maps"
            src={googleMapsEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <div className="map-place-card">
            <span className="map-place-label">Apartment building</span>
            <strong>Ghatak Bari Residency</strong>
            <p>5/1A/1 Shyampukur Street, Shyam Bazar, Kolkata, West Bengal 700004</p>
            <a href={googleMapsUrl} target="_blank" rel="noreferrer">View on Google Maps <ArrowRight size={14} /></a>
          </div>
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
