import { z } from 'zod';
import {
  COMMISSION_ADMIN_NOTES_MAX,
  COMMISSION_BRIEF_MAX,
  COMMISSION_DESCRIPTION_MAX,
  COMMISSION_NOTES_MAX,
  COMMISSION_OCCASION_MAX,
  COMMISSION_ROOMS,
  COMMISSION_SIZES,
  COMMISSION_STATUSES,
  COMMISSION_TIMELINE_MAX,
} from '../lib/commission.js';

const phonePattern = /^[+\d][\d\s().-]{6,24}$/;
const sizeIds = COMMISSION_SIZES.map((item) => item.id);
const roomIds = COMMISSION_ROOMS.map((item) => item.id);

export const commissionCreateBody = z.object({
  artistId: z.string().uuid(),
  artformId: z.string().uuid(),
  description: z.string().trim().min(1).max(COMMISSION_DESCRIPTION_MAX),
  brief: z.string().trim().max(COMMISSION_BRIEF_MAX).optional().nullable(),
  colours: z.array(z.string().trim().min(1).max(40)).max(12).optional().default([]),
  size: z.enum(sizeIds),
  displayLocation: z.enum(roomIds),
  occasion: z.string().trim().max(COMMISSION_OCCASION_MAX).optional().nullable(),
  additionalNotes: z.string().trim().max(COMMISSION_NOTES_MAX).optional().nullable(),
  customerName: z.string().trim().min(1).max(150),
  customerEmail: z.string().trim().email().max(255),
  customerPhone: z.string().trim().regex(phonePattern, 'Enter a valid contact number'),
});

export const commissionReferenceParam = z.object({
  reference: z.string().trim().min(8).max(32),
});

export const commissionAdminListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(COMMISSION_STATUSES).optional(),
  artistId: z.string().uuid().optional(),
  q: z.string().trim().max(120).optional(),
});

export const commissionAdminPatchBody = z.object({
  status: z.enum(COMMISSION_STATUSES).optional(),
  adminNotes: z.string().trim().max(COMMISSION_ADMIN_NOTES_MAX).nullable().optional(),
  quotedPricePaise: z.number().int().min(0).max(99_999_999_999).nullable().optional(),
  estimatedTimeline: z.string().trim().max(COMMISSION_TIMELINE_MAX).nullable().optional(),
}).refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Provide at least one admin field to update' },
);

export default {
  commissionCreateBody,
  commissionReferenceParam,
  commissionAdminListQuery,
  commissionAdminPatchBody,
};
