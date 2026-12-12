import { z } from 'zod';

export const adminGrantBody = z.object({
  email: z.string().trim().min(1, 'Enter an email address.').max(255),
}).strict();

export default {
  adminGrantBody,
};
