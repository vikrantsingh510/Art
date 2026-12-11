import { z } from 'zod';
import { VIEWING_MODES } from '../lib/viewing-schedule.js';

const phonePattern = /^[+\d][\d\s().-]{6,24}$/;

export const viewingModeQuery = z.object({
  mode: z.enum(VIEWING_MODES),
  timezone: z.string().trim().min(1).max(64).optional(),
  from: z.string().date().optional(),
  days: z.coerce.number().int().min(1).max(28).optional(),
  artworkId: z.string().uuid().optional(),
});

export const viewingBookingCreateBody = z.object({
  mode: z.enum(VIEWING_MODES),
  startsAt: z.string().datetime({ offset: true }),
  artworkIds: z.array(z.string().uuid()).max(8).optional().default([]),
  customerName: z.string().trim().min(1).max(150),
  customerEmail: z.string().trim().email().max(255),
  customerPhone: z.string().trim().regex(phonePattern, 'Enter a valid contact number'),
  customerTimezone: z.string().trim().min(1).max(64).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const viewingReferenceParam = z.object({
  reference: z.string().trim().min(8).max(32),
});

export const viewingManageQuery = z.object({
  token: z.string().trim().min(16).max(64),
});

export const viewingCancelBody = z.object({
  token: z.string().trim().min(16).max(64).optional(),
  reason: z.string().trim().max(500).optional().nullable(),
});

export const viewingRescheduleBody = z.object({
  token: z.string().trim().min(16).max(64).optional(),
  startsAt: z.string().datetime({ offset: true }),
});

export const viewingPublicRescheduleBody = z.object({
  token: z.string().trim().min(16).max(64),
  startsAt: z.string().datetime({ offset: true }),
});

export const viewingPublicCancelBody = z.object({
  token: z.string().trim().min(16).max(64),
  reason: z.string().trim().max(500).optional().nullable(),
});

export const viewingMineCancelBody = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});

export const viewingMineRescheduleBody = z.object({
  startsAt: z.string().datetime({ offset: true }),
});

export const viewingAdminListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum([
    'pending_approval',
    'approved',
    'confirmed',
    'rejected',
    'cancelled',
    'rescheduled',
    'completed',
    'calendar_failed',
  ]).optional(),
});

export const viewingRejectBody = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});

export const viewingHoursBody = z.object({
  hours: z.array(z.object({
    weekday: z.number().int().min(0).max(6),
    startMinute: z.number().int().min(0).max(1410),
    endMinute: z.number().int().min(30).max(1440),
    timezone: z.string().trim().min(1).max(64).optional(),
    isEnabled: z.boolean().optional(),
  })).max(7),
});

export const viewingAvailabilityPutBody = viewingHoursBody.extend({
  mode: z.enum(VIEWING_MODES),
});

export const viewingExceptionBody = z.object({
  mode: z.enum(VIEWING_MODES),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  exceptionType: z.enum(['holiday', 'blocked', 'unavailability']).optional(),
  reason: z.string().trim().max(500).optional().nullable(),
});

export const viewingGoogleCallbackQuery = z.object({
  code: z.string().min(1),
  state: z.string().min(1),
});

export default {
  viewingModeQuery,
  viewingBookingCreateBody,
  viewingReferenceParam,
  viewingManageQuery,
  viewingCancelBody,
  viewingRescheduleBody,
  viewingAdminListQuery,
  viewingRejectBody,
  viewingHoursBody,
  viewingAvailabilityPutBody,
  viewingExceptionBody,
  viewingGoogleCallbackQuery,
  viewingMineCancelBody,
  viewingMineRescheduleBody,
};
