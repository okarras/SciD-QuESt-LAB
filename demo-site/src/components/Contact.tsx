const contacts = [
  {
    name: 'Oliver Karras',
    roleLines: ['Head of Curation and', 'Community Building, ORKG'],
    org: 'TIB – Leibniz Information Centre for Science and Technology',
    email: 'oliver.karras@tib.eu',
    website: 'https://www.oliver-karras.de/',
    websiteLabel: 'Website',
  },
];

export default function Contact() {
  return (
    <section className="section section--alt" id="contact" aria-labelledby="contact-title">
      <div className="section-inner">
        <h2 className="section-title" id="contact-title">
          Get in <span className="gradient-text">touch</span>
        </h2>
        <p className="section-subtitle">
          Interested in SciD-QuESt — a collaboration, an integration, or using it on your own papers?
          Write to Oliver Karras.
        </p>

        <div className="contact-grid">
          {contacts.map((person) => (
            <article className="contact-card" key={person.email}>
              <p className="contact-card__role">
                {person.roleLines.map((line) => (
                  <span className="contact-card__role-line" key={line}>
                    {line}
                  </span>
                ))}
              </p>
              <h3 className="contact-card__name">{person.name}</h3>
              <p className="contact-card__org">{person.org}</p>
              <div className="contact-card__actions">
                <a className="btn btn-primary btn-sm" href={`mailto:${person.email}`}>
                  {person.email}
                </a>
                <a
                  className="btn btn-ghost-light btn-sm"
                  href={person.website}
                  target="_blank"
                  rel="noreferrer"
                >
                  {person.websiteLabel}
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
