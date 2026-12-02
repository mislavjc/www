import { Experience } from 'components/v2/experience';
import { Globe } from 'components/v2/globe';
import { Header } from 'components/v2/header';
import { Hero } from 'components/v2/hero';
import { Music } from 'components/v2/music';
import { Passport } from 'components/v2/passport';
import { Photography } from 'components/v2/photography';
import { Postcard } from 'components/v2/postcard';
import { Projects } from 'components/v2/projects';
import { Section } from 'components/v2/section';
import 'components/v2/v2.css';

const HomePage = () => (
  <div className="v2" id="top">
    <Header />
    <main id="main">
      <Hero />
      <Section id="projects" number="01" title="Projects">
        <Projects />
      </Section>
      <Section id="passport" number="02" title="Passport">
        <Passport />
      </Section>
      <Section id="countries" number="03" title="Countries">
        <Globe />
      </Section>
      <Section id="music" number="04" title="Music">
        <Music />
      </Section>
      <Section id="photography" number="05" title="Photography">
        <Photography />
      </Section>
      <Section id="experience" number="06" title="Experience">
        <Experience />
      </Section>
    </main>
    <Section id="about" number="07" title="About">
      <Postcard />
    </Section>
  </div>
);

export default HomePage;
