import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import {
  BUSINESS_TIMEZONE,
  GURUGRAM_LOCATION,
  modeUsesMeet,
} from '../lib/viewing-schedule.js';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

function calendarEnv() {
  return {
    clientId: process.env.GOOGLE_CALENDAR_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET || '',
    redirectUri: process.env.GOOGLE_CALENDAR_REDIRECT_URI
      || `${env.FRONTEND_URL.replace(/\/$/, '')}/api/v1/viewings/google/callback`,
    stateSecret: process.env.GOOGLE_CALENDAR_STATE_SECRET
      || process.env.GOOGLE_CALENDAR_CLIENT_SECRET
      || 'dev-viewing-oauth-state',
  };
}

export function googleCalendarConfigured() {
  const { clientId, clientSecret } = calendarEnv();
  return Boolean(clientId && clientSecret);
}

export function googleCalendarScopes() {
  return SCOPES.split(' ');
}

function signState(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', calendarEnv().stateSecret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function parseOAuthState(state) {
  const raw = String(state || '');
  const dot = raw.lastIndexOf('.');
  if (dot < 1) {
    throw new ApiError(400, 'Invalid OAuth state');
  }
  const body = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = createHmac('sha256', calendarEnv().stateSecret).update(body).digest('base64url');
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    throw new ApiError(400, 'Invalid OAuth state');
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    throw new ApiError(400, 'Invalid OAuth state');
  }
  if ((!payload?.salon && !payload?.resourceId) || !payload.exp || payload.exp < Date.now()) {
    throw new ApiError(400, 'OAuth state has expired');
  }
  return payload;
}

export function createGoogleCalendarAdapter({ fetchImpl = fetch } = {}) {
  async function readJson(response) {
    const text = await response.text();
    try {
      return text ? JSON.parse(text) : {};
    } catch {
      return { error: text };
    }
  }

  return {
    configured: googleCalendarConfigured,

    authorizationUrl({ adminUserId, salon = true } = {}) {
      if (!googleCalendarConfigured()) {
        throw new ApiError(503, 'Google Calendar is not configured');
      }
      const { clientId, redirectUri } = calendarEnv();
      const state = signState({
        salon: salon !== false,
        adminUserId,
        exp: Date.now() + 10 * 60 * 1000,
        nonce: String(Date.now()),
      });
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: SCOPES,
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: 'true',
        state,
      });
      return `${AUTH_URL}?${params.toString()}`;
    },

    parseState: parseOAuthState,

    async exchangeCode(code) {
      if (!googleCalendarConfigured()) {
        throw new ApiError(503, 'Google Calendar is not configured');
      }
      const { clientId, clientSecret, redirectUri } = calendarEnv();
      const response = await fetchImpl(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const body = await readJson(response);
      if (!response.ok || !body.refresh_token && !body.access_token) {
        throw new ApiError(502, 'Google authorization did not return tokens');
      }
      let email = null;
      if (body.access_token) {
        const profile = await fetchImpl(USERINFO_URL, {
          headers: { Authorization: `Bearer ${body.access_token}` },
        });
        if (profile.ok) {
          const info = await readJson(profile);
          email = info.email || null;
        }
      }
      return {
        refreshToken: body.refresh_token || null,
        accessToken: body.access_token || null,
        expiresAt: body.expires_in
          ? new Date(Date.now() + Number(body.expires_in) * 1000)
          : null,
        email,
      };
    },

    async refreshAccessToken(resource) {
      if (!resource?.googleRefreshToken) {
        throw new ApiError(409, 'Google Calendar is not connected');
      }
      const { clientId, clientSecret } = calendarEnv();
      const response = await fetchImpl(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: resource.googleRefreshToken,
          grant_type: 'refresh_token',
        }),
      });
      const body = await readJson(response);
      if (!response.ok || !body.access_token) {
        const error = new Error('Google Calendar token refresh failed');
        error.code = 'calendar_token_refresh_failed';
        throw error;
      }
      return {
        accessToken: body.access_token,
        expiresAt: body.expires_in
          ? new Date(Date.now() + Number(body.expires_in) * 1000)
          : new Date(Date.now() + 50 * 60 * 1000),
      };
    },

    async ensureAccessToken(resource, persistTokens) {
      const fresh = resource.googleAccessToken
        && resource.googleTokenExpiresAt
        && new Date(resource.googleTokenExpiresAt).getTime() > Date.now() + 60_000;
      if (fresh) {
        return resource.googleAccessToken;
      }
      const tokens = await this.refreshAccessToken(resource);
      if (typeof persistTokens === 'function') {
        await persistTokens(tokens);
      }
      return tokens.accessToken;
    },

    eventBody(booking, resource) {
      const usesMeet = modeUsesMeet(booking.mode);
      const location = booking.mode === 'in_person'
        ? (resource.locationLabel || GURUGRAM_LOCATION)
        : undefined;
      const body = {
        summary: `Art Nzuri viewing ${booking.reference}`,
        description: [
          `Live studio viewing (${booking.mode})`,
          `Customer: ${booking.customerName}`,
          `Reference: ${booking.reference}`,
        ].join('\n'),
        start: {
          dateTime: new Date(booking.startsAt).toISOString(),
          timeZone: BUSINESS_TIMEZONE,
        },
        end: {
          dateTime: new Date(booking.endsAt).toISOString(),
          timeZone: BUSINESS_TIMEZONE,
        },
        attendees: [
          { email: booking.customerEmail },
        ].filter(Boolean),
      };
      if (location) {
        body.location = location;
      }
      if (usesMeet) {
        body.conferenceData = {
          createRequest: {
            requestId: booking.calendarRequestId || booking.id,
            conferenceSolutionKey: { type: 'hangoutsMeet' },
          },
        };
      }
      return body;
    },

    meetUrlFromEvent(event) {
      if (event?.hangoutLink) {
        return event.hangoutLink;
      }
      const entry = event?.conferenceData?.entryPoints?.find((item) => item.entryPointType === 'video');
      return entry?.uri || null;
    },

    async createEvent({ resource, booking, persistTokens }) {
      if (booking.calendarEventId) {
        return {
          eventId: booking.calendarEventId,
          meetUrl: booking.meetUrl || null,
          reused: true,
        };
      }
      const accessToken = await this.ensureAccessToken(resource, persistTokens);
      const calendarId = encodeURIComponent(resource.googleCalendarId || 'primary');
      const usesMeet = modeUsesMeet(booking.mode);
      const url = `${CALENDAR_API}/calendars/${calendarId}/events?conferenceDataVersion=${usesMeet ? 1 : 0}`;
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(this.eventBody(booking, resource)),
      });
      const event = await readJson(response);
      if (!response.ok || !event.id) {
        const error = new Error(event.error?.message || 'Google Calendar event creation failed');
        error.code = 'calendar_create_failed';
        throw error;
      }
      return {
        eventId: event.id,
        meetUrl: usesMeet ? this.meetUrlFromEvent(event) : null,
        reused: false,
      };
    },

    async updateEvent({ resource, booking, persistTokens }) {
      if (!booking.calendarEventId) {
        return this.createEvent({ resource, booking, persistTokens });
      }
      const accessToken = await this.ensureAccessToken(resource, persistTokens);
      const calendarId = encodeURIComponent(resource.googleCalendarId || 'primary');
      const usesMeet = modeUsesMeet(booking.mode);
      const url = `${CALENDAR_API}/calendars/${calendarId}/events/${encodeURIComponent(booking.calendarEventId)}?conferenceDataVersion=${usesMeet ? 1 : 0}`;
      const response = await fetchImpl(url, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(this.eventBody(booking, resource)),
      });
      const event = await readJson(response);
      if (!response.ok) {
        const error = new Error(event.error?.message || 'Google Calendar event update failed');
        error.code = 'calendar_update_failed';
        throw error;
      }
      return {
        eventId: event.id || booking.calendarEventId,
        meetUrl: usesMeet ? (this.meetUrlFromEvent(event) || booking.meetUrl || null) : null,
      };
    },

    async deleteEvent({ resource, booking, persistTokens }) {
      if (!booking.calendarEventId || !resource?.googleRefreshToken) {
        return { deleted: false };
      }
      const accessToken = await this.ensureAccessToken(resource, persistTokens);
      const calendarId = encodeURIComponent(resource.googleCalendarId || 'primary');
      const url = `${CALENDAR_API}/calendars/${calendarId}/events/${encodeURIComponent(booking.calendarEventId)}`;
      const response = await fetchImpl(url, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok && response.status !== 404 && response.status !== 410) {
        const error = new Error('Google Calendar event deletion failed');
        error.code = 'calendar_delete_failed';
        throw error;
      }
      return { deleted: true };
    },
  };
}

export const googleCalendarAdapter = createGoogleCalendarAdapter();

export default {
  createGoogleCalendarAdapter,
  googleCalendarAdapter,
  googleCalendarConfigured,
  googleCalendarScopes,
  parseOAuthState,
};
