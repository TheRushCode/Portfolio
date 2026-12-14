import { Content, User } from './models.js';
import { projects } from '../../shared/src/projects.js';
import { resourceSchemas, type ResourceName } from '../../shared/src/contracts.js';
import { passwordSchema } from '../../shared/src/contracts.js';
import { hashPassword } from './security.js';

export async function seedContent() {
  const initial: { kind: ResourceName; data: unknown }[] = [
    {
      kind: 'profile',
      data: {
        title: 'Rushikesh Waghmare',
        slug: 'rushikesh',
        publicationStatus: 'published',
        name: 'Rushikesh Waghmare',
        profileImage: '/images/portrait.webp',
        professionalTitle: 'Full-Stack Software Developer',
        heroDescription:
          'I build practical web applications and digital products that solve real-world problems.',
        biography:
          'I am a final-year Computer Science and Engineering student focused on MERN stack development, AI-powered applications, SaaS products and business automation.',
        availability: 'Open to opportunities',
        githubUrl: 'https://github.com/TheRushCode',
        linkedinUrl: 'https://www.linkedin.com/in/rushikesh-waghmare/',
        facebookUrl: 'https://www.facebook.com/rushi.waghmare.2025/about_contact_and_basic_info',
        careerObjectives:
          'Build useful software, keep learning, and grow a software development agency.',
      },
    },
    {
      kind: 'settings',
      data: {
        title: 'Site settings',
        slug: 'site',
        publicationStatus: 'published',
        siteTitle: 'TheRushCode',
        siteDescription: 'Rushikesh Waghmare — full-stack software developer.',
      },
    },
    {
      kind: 'projects',
      data: {
        title: 'DairySync',
        slug: 'dairysync',
        publicationStatus: 'published',
        featured: true,
        displayOrder: 0,
        category: 'SaaS / Business Automation',
        status: 'In development',
        shortDescription: 'An offline-first dairy collection application for collection centers.',
        description:
          'A source-verified local core release with a React and TypeScript interface, Express API, MongoDB transactions and Dexie for offline operation. Production hosting and provider configuration require separate verification.',
        problemStatement:
          'Dairy collection centers need consistent records for deliveries, rate charts, farmer balances and settlements, including when connectivity is limited.',
        solution:
          'Role-based owner, operator and accountant workflows with synchronization and transactional financial updates.',
        targetUsers: ['Dairy collection center owners', 'Collection operators', 'Accountants'],
        features: [
          'Farmer management and rate chart publication',
          'Milk collection with FAT and measured SNF inputs',
          'Advances, feed charges and settlements',
          'Owner, operator and accountant authorization',
          'Offline synchronization',
          'Email verification and password recovery endpoints',
        ],
        technologies: ['React', 'TypeScript', 'Express.js', 'MongoDB', 'Dexie'],
        architecture:
          'React client with Dexie-backed offline state. Express authentication, synchronization and command endpoints. MongoDB replica-set transactions protect writes.',
        implementation:
          'Repository README and API source reviewed on 14 December 2026. Deployed DairySync workflows were not exercised during this rebuild.',
        futureImprovements:
          'Infrastructure backups, automated WhatsApp, subscription checkout, payouts, tanker dispatch and a farmer login app require configuration or further implementation according to the source README.',
        githubUrl: 'https://github.com/TheRushCode/DairySync',
        liveUrl: 'https://dairy-sync-nine.vercel.app/',
      },
    },
    {
      kind: 'projects',
      data: {
        title: 'Mauli Tours and Travels',
        slug: 'mauli-tours-and-travels',
        publicationStatus: 'published',
        category: 'Travel / Booking Management',
        status: 'In development',
        displayOrder: 1,
        shortDescription: 'A travel inquiry and fleet management application.',
        description:
          'The public repository documents a React and TypeScript frontend, Express API and MongoDB persistence. Customers estimate fares and submit trip inquiries. The owner console manages inquiries, rates and calendar blocks.',
        features: [
          'Fare estimates and trip inquiries',
          'Owner inquiry management',
          'Fleet rates and calendar blocks',
          'Temporary vehicle holds and confirmed reservations',
        ],
        technologies: ['React', 'TypeScript', 'Express.js', 'MongoDB'],
        implementation:
          'The source README references the legacy sahyadri_travels database name. One listing is maintained for this repository. The historical brand rename remains unconfirmed.',
        githubUrl: 'https://github.com/TheRushCode/maulikrupatoursandtravels',
      },
    },
    ...projects.map((project, index) => ({
      kind: 'projects' as const,
      data: {
        title: project.title,
        slug: project.slug,
        publicationStatus: 'published',
        shortDescription: 'An original project preserved from the existing portfolio.',
        thumbnail: project.image
          ? '/images/' +
            (
              {
                'portfolio.jpg': 'portfolio.webp',
                'Landing Page.png': 'landing-page.webp',
                'calculator.png': 'calculator.webp',
              } as Record<string, string>
            )[project.image]
          : '',
        liveUrl: project.url,
        status: 'Completed',
        displayOrder: index,
        category: 'Web development',
      },
    })),
    {
      kind: 'education',
      data: {
        title: 'B.Tech Computer Science and Engineering',
        slug: 'btech-cse',
        publicationStatus: 'published',
        degree: 'B.Tech',
        specialization: 'Computer Science and Engineering',
        current: true,
        description:
          'Final-year student. Institution and graduation dates will be added once confirmed.',
      },
    },
    ...[
      'React',
      'JavaScript',
      'HTML',
      'CSS',
      'Node.js',
      'Express.js',
      'MongoDB',
      'Git',
      'GitHub',
    ].map((title, index) => ({
      kind: 'skills' as const,
      data: {
        title,
        slug: title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/-$/, ''),
        category:
          index < 4 ? 'Frontend' : index < 7 ? 'Backend and databases' : 'Development tools',
        publicationStatus: 'published',
      },
    })),
    ...['Website development', 'Full-stack web applications', 'Business automation'].map(
      (title, index) => ({
        kind: 'services' as const,
        data: {
          title,
          slug: ['websites', 'web-applications', 'automation'][index],
          shortDescription: [
            'Responsive websites for professionals and businesses.',
            'End-to-end applications with usable interfaces and reliable APIs.',
            'Tools that simplify repetitive business workflows.',
          ][index],
          publicationStatus: 'published',
        },
      }),
    ),
    // These briefs remain private until their actual implementation details are confirmed.
    ...[
      'DairySync',
      'CareerOS',
      'Mauli Tours and Travels',
      'Code Snippet Marketplace',
      'Traditional Maharashtrian Snacks Website',
      'Private Document Portal',
      'Pets and Livestock Marketplace',
      'Restaurant Management Platform',
    ].map((title) => ({
      kind: 'projects' as const,
      data: {
        title,
        slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        shortDescription: 'Details from the owner’s brief await verification before publication.',
        status: 'Planned',
        publicationStatus: 'draft',
      },
    })),
  ];
  for (const entry of initial) {
    const data = resourceSchemas[entry.kind].parse(entry.data);
    await Content.updateOne(
      { kind: entry.kind, 'data.slug': data.slug },
      {
        $setOnInsert: {
          kind: entry.kind,
          data,
          publishedAt: data.publicationStatus === 'published' ? new Date() : undefined,
          version: 1,
        },
      },
      { upsert: true },
    );
  }
}
export async function provisionAdmin(email: string, password: string) {
  const existing = await User.findOne({ role: 'admin' });
  if (existing) return { created: false, email: existing.email };
  const passwordHash = await hashPassword(passwordSchema.parse(password));
  await User.create({
    name: 'Rushikesh Waghmare',
    email: email.toLowerCase(),
    passwordHash,
    role: 'admin',
    isActive: true,
  });
  return { created: true, email };
}
