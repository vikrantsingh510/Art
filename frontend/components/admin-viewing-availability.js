'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError } from '@/lib/api';
import { businessDatetimeLocalToUtcIso, VIEWING_BUSINESS_TIMEZONE } from '@/lib/viewing-time';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function minutesToInput(value) {
  const hour = Math.floor(Number(value || 0) / 60);
  const minute = Number(value || 0) % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function inputToMinutes(value) {
  const [hour, minute] = String(value || '00:00').split(':').map(Number);
  return hour * 60 + minute;
}

export function AdminViewingAvailability({ initialAvailability, token }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const modes = initialAvailability?.modes || [];

  async function run(action) {
    setError('');
    try {
      await action();
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Update failed.');
    }
  }

  return (
    <div className="space-y-10">
      {error ? <p className="text-sm text-error" role="alert">{error}</p> : null}
      <section className="space-y-3">
        <p className="text-sm text-patina">
          Calendar {initialAvailability?.calendarConfigured
            ? (initialAvailability.calendarConnected
              ? (initialAvailability.calendarEmail || 'connected')
              : 'not connected')
            : 'not configured'}
        </p>
        {initialAvailability?.calendarConfigured ? (
          <button
            className="btn-secondary"
            type="button"
            onClick={() => run(async () => {
              const data = await api.viewingSalonCalendarConnect({ token });
              if (data.url) {
                window.location.href = data.url;
              }
            })}
          >
            Connect salon Google Calendar
          </button>
        ) : (
          <p className="text-sm text-patina">
            Set GOOGLE_CALENDAR_CLIENT_ID and GOOGLE_CALENDAR_CLIENT_SECRET to enable Calendar and Meet.
          </p>
        )}
      </section>

      {modes.map((schedule) => (
        <section key={schedule.mode} className="space-y-4 border border-fillet p-4">
          <h2 className="font-display text-2xl">{schedule.label}</h2>
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const hours = WEEKDAYS.map((_, weekday) => ({
                weekday,
                isEnabled: form.get(`enabled-${weekday}`) === 'on',
                startMinute: inputToMinutes(form.get(`start-${weekday}`)),
                endMinute: inputToMinutes(form.get(`end-${weekday}`)),
              })).filter((row) => row.isEnabled);
              run(() => api.replaceViewingAvailability({ mode: schedule.mode, hours }, { token }));
            }}
          >
            {WEEKDAYS.map((label, weekday) => {
              const row = (schedule.hours || []).find((item) => item.weekday === weekday);
              return (
                <div key={label} className="grid grid-cols-[7rem_2rem_8rem_8rem] gap-2 items-center text-sm">
                  <span>{label}</span>
                  <input type="checkbox" name={`enabled-${weekday}`} defaultChecked={Boolean(row?.isEnabled)} />
                  <input type="time" className="field-input" name={`start-${weekday}`} defaultValue={minutesToInput(row?.startMinute ?? 11 * 60)} />
                  <input type="time" className="field-input" name={`end-${weekday}`} defaultValue={minutesToInput(row?.endMinute ?? 18 * 60)} />
                </div>
              );
            })}
            <button className="btn-secondary" type="submit">Save hours</button>
          </form>
          <form
            className="grid md:grid-cols-4 gap-3 items-end"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const startsAt = businessDatetimeLocalToUtcIso(form.get('startsAt'), VIEWING_BUSINESS_TIMEZONE);
              const endsAt = businessDatetimeLocalToUtcIso(form.get('endsAt'), VIEWING_BUSINESS_TIMEZONE);
              if (!startsAt || !endsAt) {
                setError('Choose valid exception times in the salon timezone.');
                return;
              }
              run(() => api.createViewingException({
                mode: schedule.mode,
                startsAt,
                endsAt,
                exceptionType: form.get('exceptionType'),
                reason: form.get('reason') || undefined,
              }, { token }));
            }}
          >
            <label>
              <span className="label-md text-patina">Block from</span>
              <input className="field-input" type="datetime-local" name="startsAt" required />
            </label>
            <label>
              <span className="label-md text-patina">To</span>
              <input className="field-input" type="datetime-local" name="endsAt" required />
            </label>
            <label>
              <span className="label-md text-patina">Type</span>
              <select className="field-input" name="exceptionType" defaultValue="blocked">
                <option value="blocked">Blocked</option>
                <option value="holiday">Holiday</option>
                <option value="unavailability">Unavailability</option>
              </select>
            </label>
            <button className="btn-secondary" type="submit">Add exception</button>
          </form>
          <ul className="text-sm space-y-1">
            {(schedule.exceptions || []).map((item) => (
              <li key={item.id}>
                {item.exceptionType}: {new Date(item.startsAt).toLocaleString()} – {new Date(item.endsAt).toLocaleString()}
                {' '}
                <button
                  className="underline"
                  type="button"
                  onClick={() => run(() => api.deleteViewingException(item.id, { token }))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
