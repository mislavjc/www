import { currentLocation } from 'lib/data';

const links = [
  { id: 'projects', label: 'Projects' },
  { id: 'passport', label: 'Passport' },
  { id: 'countries', label: 'Countries' },
  { id: 'music', label: 'Music' },
  { id: 'photography', label: 'Photography' },
  { id: 'experience', label: 'Experience' },
  { id: 'about', label: 'About' },
];

export const Header = () => (
  <header className="v2-header">
    <a href="#top" className="v2-strong" style={{ textDecoration: 'none' }}>
      Mislav
    </a>
    <nav aria-label="Sections">
      {links.map((link) => (
        <a key={link.id} href={`#${link.id}`}>
          {link.label}
        </a>
      ))}
    </nav>
    <span className="v2-header-end v2-mute">
      Currently in {currentLocation}
    </span>
  </header>
);
