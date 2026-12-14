import { z } from 'zod';

const text = z.string().trim().max(30000);
const short = z.string().trim().max(500);
const url = z.union([
  z.url().refine((value) => /^https?:\/\//.test(value), 'Use HTTP or HTTPS'),
  z.literal(''),
]);
const image = z
  .string()
  .max(500)
  .refine(
    (value) => !value || /^\/[a-zA-Z0-9/% ._-]+$/.test(value) || /^https:\/\//.test(value),
    'Use a relative image path or HTTPS URL',
  );
const list = z.array(short).max(100).default([]);
const base = {
  title: z.string().trim().min(1).max(180),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(180),
  publicationStatus: z.enum(['draft', 'published', 'archived']).default('draft'),
  displayOrder: z.number().int().min(0).max(10000).default(0),
  featured: z.boolean().default(false),
};
const seo = z
  .object({ title: short.default(''), description: short.default('') })
  .default({ title: '', description: '' });
const timeline = {
  ...base,
  organization: short.default(''),
  location: short.default(''),
  startDate: short.default(''),
  endDate: short.default(''),
  current: z.boolean().default(false),
  description: text.default(''),
  technologies: list,
  achievements: list,
};
export const resourceSchemas = {
  profile: z
    .object({
      ...base,
      name: short.min(1),
      professionalTitle: short.min(1),
      heroDescription: short,
      biography: text,
      profileImage: image.default('/photo2.jpg'),
      availability: z.enum([
        'Open to opportunities',
        'Available for freelance projects',
        'Available for internships',
        'Currently unavailable',
      ]),
      location: short.default(''),
      publicEmail: z.union([z.email(), z.literal('')]).default(''),
      githubUrl: url.default(''),
      linkedinUrl: url.default(''),
      facebookUrl: url.default(''),
      instagramUrl: url.default(''),
      careerObjectives: text.default(''),
    })
    .strict(),
  projects: z
    .object({
      ...base,
      shortDescription: short.default(''),
      description: text.default(''),
      problemStatement: text.default(''),
      solution: text.default(''),
      targetUsers: list,
      objectives: list,
      features: list,
      technologies: list,
      category: short.default('Web development'),
      status: z
        .enum(['Live', 'Completed', 'In development', 'Prototype', 'Planned', 'Archived'])
        .default('In development'),
      thumbnail: image.default(''),
      screenshots: z.array(image).max(20).default([]),
      architecture: text.default(''),
      implementation: text.default(''),
      databaseDesign: text.default(''),
      challenges: text.default(''),
      futureImprovements: text.default(''),
      timeline: short.default(''),
      githubUrl: url.default(''),
      liveUrl: url.default(''),
      seo,
    })
    .strict(),
  skills: z
    .object({
      ...base,
      category: short,
      icon: short.default(''),
      description: text.default(''),
      proficiency: z
        .enum(['Experienced', 'Comfortable', 'Currently learning'])
        .default('Comfortable'),
      relatedProjects: list,
    })
    .strict(),
  education: z
    .object({ ...timeline, degree: short, specialization: short.default(''), coursework: list })
    .strict(),
  experience: z.object({ ...timeline, employmentType: short.default('') }).strict(),
  services: z
    .object({
      ...base,
      shortDescription: short,
      description: text.default(''),
      technologies: list,
      useCases: list,
      relatedProjects: list,
      inquiryLabel: short.default('Discuss your project'),
    })
    .strict(),
  certifications: z
    .object({
      ...base,
      organization: short,
      issueDate: short.default(''),
      expirationDate: short.default(''),
      credentialId: short.default(''),
      verificationUrl: url.default(''),
      media: image.default(''),
      description: text.default(''),
      relatedSkills: list,
    })
    .strict(),
  blogs: z
    .object({
      ...base,
      excerpt: short,
      content: text,
      coverImage: image.default(''),
      category: short.default('Engineering'),
      tags: list,
      seo,
    })
    .strict(),
  resumes: z.object({ ...base, file: image, description: text.default('') }).strict(),
  settings: z
    .object({
      ...base,
      siteTitle: short.min(1),
      siteDescription: short,
      defaultTheme: z.enum(['dark', 'light', 'system']).default('system'),
      analyticsEnabled: z.boolean().default(false),
      notificationEnabled: z.boolean().default(true),
      acknowledgementEnabled: z.boolean().default(false),
      hiddenSections: list,
      featuredRepositories: list,
    })
    .strict(),
};
export type ResourceName = keyof typeof resourceSchemas;
export const resourceNames = Object.keys(resourceSchemas) as ResourceName[];
export type ContentData = z.infer<(typeof resourceSchemas)[ResourceName]>;
export type ContentRecord = {
  id: string;
  kind: ResourceName;
  data: ContentData;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  version: number;
};
export const inquirySchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.email().max(254),
    company: short.default(''),
    inquiryType: z
      .enum([
        'Job opportunity',
        'Internship opportunity',
        'Freelance project',
        'Business collaboration',
        'Software development inquiry',
        'Technical discussion',
        'General inquiry',
      ])
      .default('General inquiry'),
    subject: z.string().trim().min(3).max(200),
    message: z.string().trim().min(20).max(5000),
    budget: short.default(''),
    timeline: short.default(''),
    privacy: z.literal(true),
    website: z.string().max(200).default(''),
  })
  .strict();
export const passwordSchema = z
  .string()
  .min(12)
  .max(128)
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[0-9]/, 'Include a number');
export const loginSchema = z
  .object({
    email: z.email().transform((value) => value.toLowerCase()),
    password: z.string().min(1).max(128),
  })
  .strict();
export const messageStatuses = [
  'new',
  'read',
  'in progress',
  'replied',
  'closed',
  'spam',
  'archived',
] as const;
export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
