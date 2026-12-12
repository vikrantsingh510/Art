const FALLBACK_SUBJECT = "Maison d'Art notification";

function greeting(payload = {}) {
  const name = String(payload.fullName || '').trim();
  return name ? `Hello ${name},` : 'Hello,';
}

export const EMAIL_TEMPLATES = {
  'customer.welcome': {
    subject: "Welcome to Maison d'Art",
    text(payload) {
      return [
        greeting(payload),
        '',
        'Your customer account is ready. You can browse the gallery and save artworks to your collection.',
        '',
        "Maison d'Art",
      ].join('\n');
    },
  },
  'order.pending_payment': {
    subject: 'Your artwork reservation is being held',
    text(payload) {
      const orderNumber = payload.orderNumber || 'your order';
      return [
        greeting(payload),
        '',
        `We have received ${orderNumber} and are holding the selected artwork while checkout is completed.`,
        'This message does not confirm a completed purchase.',
        '',
        "Maison d'Art",
      ].join('\n');
    },
  },
  'order.confirmed': {
    subject: 'Your order is confirmed',
    text(payload) {
      const orderNumber = payload.orderNumber || 'your order';
      return [
        greeting(payload),
        '',
        `Order ${orderNumber} is confirmed and will be prepared for fulfilment.`,
        '',
        "Maison d'Art",
      ].join('\n');
    },
  },
  'order.status_update': {
    subject: 'An update on your order',
    text(payload) {
      const orderNumber = payload.orderNumber || 'your order';
      const status = payload.status || 'updated';
      return [
        greeting(payload),
        '',
        `There is an update on ${orderNumber}. Current status: ${status}.`,
        '',
        "Maison d'Art",
      ].join('\n');
    },
  },
  'shipment.shipped': {
    subject: 'Your order has been marked as shipped',
    text(payload) {
      const orderNumber = payload.orderNumber || 'your order';
      const tracking = payload.trackingNumber
        ? ` Tracking reference: ${payload.trackingNumber}.`
        : '';
      return [
        greeting(payload),
        '',
        `Order ${orderNumber} has been marked as shipped.${tracking}`,
        '',
        "Maison d'Art",
      ].join('\n');
    },
  },
  'viewing.requested_customer': {
    subject: 'We received your viewing request',
    text(payload) {
      return [
        greeting(payload),
        '',
        `We have received viewing request ${payload.reference || ''}. The slot is held while the salon reviews it — this is not a confirmation, and no video link is issued yet.`,
        payload.mode ? `Requested: ${payload.mode}.` : '',
        payload.startsAt ? `Requested time: ${payload.startsAt} (${payload.timezone || 'your timezone'}).` : '',
        payload.manageUrl ? `Manage this request: ${payload.manageUrl}` : '',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'commission.submitted_customer': {
    subject: 'We received your commission brief',
    text(payload) {
      return [
        greeting(payload),
        '',
        `We have received commission request ${payload.reference || ''}. This is an acknowledgement, not a confirmed price or delivery date.`,
        payload.artistName ? `Artist: ${payload.artistName}.` : '',
        payload.artformName ? `Tradition: ${payload.artformName}.` : '',
        'The salon will review the brief with the artist and contact you before any payment is requested.',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'commission.submitted_admin': {
    subject: 'New commission request',
    text(payload) {
      return [
        'A collector submitted a commission brief.',
        `Reference: ${payload.reference || ''}`,
        payload.artistName ? `Artist: ${payload.artistName}` : '',
        payload.artformName ? `Tradition: ${payload.artformName}` : '',
        'Review the request in the curatorial console. Price and timing are agreed with the collector outside this form.',
        '',
        "Maison d'Art",
      ].filter(Boolean).join('\n');
    },
  },
  'viewing.requested_admin': {
    subject: 'New live studio viewing request',
    text(payload) {
      return [
        'A collector requested a live studio viewing.',
        `Reference: ${payload.reference || ''}`,
        payload.mode ? `Mode: ${payload.mode}` : '',
        payload.startsAt ? `Time: ${payload.startsAt}` : '',
        'The slot stays reserved until you approve, reject or cancel it. Pending requests do not expire automatically.',
        '',
        "Maison d'Art",
      ].filter(Boolean).join('\n');
    },
  },
  'viewing.confirmed_customer': {
    subject: 'Your viewing is confirmed',
    text(payload) {
      return [
        greeting(payload),
        '',
        `Viewing ${payload.reference || ''} is confirmed.`,
        payload.mode ? `Mode: ${payload.mode}` : '',
        payload.startsAt ? `Time: ${payload.startsAt} (${payload.timezone || ''})` : '',
        payload.meetUrl ? `Join the video call: ${payload.meetUrl}` : '',
        payload.location ? `Location: ${payload.location}` : '',
        payload.manageUrl ? `Manage this viewing: ${payload.manageUrl}` : '',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'viewing.confirmed_host': {
    subject: 'A viewing has been confirmed',
    text(payload) {
      return [
        greeting(payload),
        '',
        `Viewing ${payload.reference || ''} is confirmed.`,
        payload.startsAt ? `Time: ${payload.startsAt}` : '',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'viewing.rejected_customer': {
    subject: 'Update on your viewing request',
    text(payload) {
      return [
        greeting(payload),
        '',
        `We cannot confirm viewing ${payload.reference || ''} as requested.`,
        payload.reason ? `Note: ${payload.reason}` : '',
        'You may request another time from the live studio viewing page.',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'viewing.cancelled_customer': {
    subject: 'Your viewing has been cancelled',
    text(payload) {
      return [
        greeting(payload),
        '',
        `Viewing ${payload.reference || ''} has been cancelled.`,
        payload.reason ? `Note: ${payload.reason}` : '',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'viewing.cancelled_host': {
    subject: 'A viewing has been cancelled',
    text(payload) {
      return [
        greeting(payload),
        '',
        `Viewing ${payload.reference || ''} has been cancelled.`,
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'viewing.rescheduled_customer': {
    subject: 'Your viewing time has changed',
    text(payload) {
      return [
        greeting(payload),
        '',
        `Viewing ${payload.reference || ''} has been moved.`,
        payload.startsAt ? `New time: ${payload.startsAt} (${payload.timezone || ''})` : '',
        'If this was a collector change to a confirmed session, the salon will confirm the new time before a video link is issued.',
        payload.manageUrl ? `Manage this viewing: ${payload.manageUrl}` : '',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'viewing.rescheduled_host': {
    subject: 'A viewing has been rescheduled',
    text(payload) {
      return [
        greeting(payload),
        '',
        `Viewing ${payload.reference || ''} has a new time.`,
        payload.startsAt ? `Time: ${payload.startsAt}` : '',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'viewing.calendar_failed_admin': {
    subject: 'Viewing calendar integration failed',
    text(payload) {
      return [
        `Calendar creation failed for viewing ${payload.reference || ''}.`,
        'The slot remains reserved. Retry from the admin viewing record.',
        payload.reason ? `Error: ${payload.reason}` : '',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'viewing.reminder_customer': {
    subject: 'Your viewing is coming up',
    text(payload) {
      return [
        greeting(payload),
        '',
        `A reminder for viewing ${payload.reference || ''}.`,
        payload.startsAt ? `Time: ${payload.startsAt} (${payload.timezone || ''})` : '',
        payload.meetUrl ? `Join: ${payload.meetUrl}` : '',
        payload.location ? `Location: ${payload.location}` : '',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'viewing.reminder_host': {
    subject: 'Upcoming live studio viewing',
    text(payload) {
      return [
        greeting(payload),
        '',
        `Viewing ${payload.reference || ''} starts soon.`,
        payload.startsAt ? `Time: ${payload.startsAt}` : '',
        '',
        "Maison d'Art",
      ].filter((line) => line !== '').join('\n');
    },
  },
  'shipment.delivered': {
    subject: 'Your order has been marked as delivered',
    text(payload) {
      const orderNumber = payload.orderNumber || 'your order';
      return [
        greeting(payload),
        '',
        `Order ${orderNumber} has been marked as delivered.`,
        '',
        "Maison d'Art",
      ].join('\n');
    },
  },
};

export function renderNotification(eventType, payload = {}) {
  const template = EMAIL_TEMPLATES[eventType];
  if (!template) {
    return {
      subject: FALLBACK_SUBJECT,
      text: [
        greeting(payload),
        '',
        'There is an update related to your Maison d\'Art account or order.',
        '',
        "Maison d'Art",
      ].join('\n'),
    };
  }

  return {
    subject: template.subject,
    text: template.text(payload),
  };
}

export default {
  EMAIL_TEMPLATES,
  renderNotification,
};
