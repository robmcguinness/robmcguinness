import { defineCollection, z } from 'astro:content';
import { glob, file } from 'astro/loaders';

const blogs = defineCollection({
  loader: glob({ base: 'src/content/blog', pattern: '*.md' }),
  schema: z.object({
    description: z.string(),
    image: z.string().optional(),
    publishDate: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    title: z.string(),
  }),
});

const jobs = defineCollection({
  loader: file('src/content/jobs.json'),
  schema: z.object({
    company: z.string(),
    id: z.number(),
    location: z.string().optional(),
    logo: z.string(),
    positions: z.array(
      z.object({
        from: z.string(),
        title: z.string(),
        to: z.string(),
      }),
    ),
  }),
});

export const collections = {
  blogs,
  jobs,
};
