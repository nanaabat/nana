/**
 * Calendar / meeting provider seam.
 * v1 uses ICS + static Zoom (no OAuth refresh tokens).
 * Google Calendar / Zoom OAuth can implement these later and store tokens in
 * `integration_credentials`.
 */

export type CalendarAvailabilitySlot = {
  startsAt: string;
  endsAt: string;
  hostEmail: string;
};

export type CalendarProvider = {
  listAvailability: (input: {
    hostEmail: string;
    durationMinutes: number;
    from: string;
    to: string;
  }) => Promise<CalendarAvailabilitySlot[]>;
  createEvent: (input: {
    hostEmail: string;
    applicantEmail: string;
    title: string;
    startsAt: string;
    endsAt: string;
    description?: string;
  }) => Promise<{ externalEventId: string }>;
  cancelEvent: (input: {
    hostEmail: string;
    externalEventId: string;
  }) => Promise<void>;
};

export type MeetingProvider = {
  createMeeting: (input: {
    title: string;
    startsAt: string;
    endsAt: string;
  }) => Promise<{ joinUrl: string; meetingId?: string }>;
};

/** Placeholder — wire GoogleCalendarProvider when OAuth is enabled. */
export const calendarProviderName = "ics_static" as const;

/** Placeholder — wire ZoomOauthProvider when OAuth is enabled. */
export const meetingProviderName = "static_zoom" as const;
