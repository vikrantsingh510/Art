export const RAKING_LIGHT_ANGLES = ['left', 'center', 'right'];
export const RAKING_LIGHT_VIEWING_HREF = '/live-studio-viewing';

export const RAKING_LIGHT_COPY = {
  control: 'Raking light',
  exit: 'Back to gallery',
  heading: 'Photographs under raking light',
  disclosure:
    'These are studio photographs of this work taken under low-angle lighting from the left, the front and the right. Drag across the photograph or use the slider to blend those captured stills. Phone tilt is optional and is never requested automatically. This does not move a physical lamp, reconstruct the surface in three dimensions, detect gold leaf or brushwork automatically, or verify authenticity.',
  sliderLabel: 'Lighting direction',
  stageLabel: 'Move raking light across the photographed surface',
  tiltEnable: 'Use phone tilt',
  tiltDisable: 'Stop using tilt',
  tiltDenied: 'Tilt permission was not granted. Use the photograph or slider instead.',
  tiltUnsupported: 'This browser does not support device orientation. Use the photograph or slider.',
  reducedMotionNote: 'Reduced motion is on, so the control snaps to left, centre or right photographs.',
  loading: 'Loading photograph…',
  error: 'This photograph could not be loaded. Try another lighting direction, or return to the gallery.',
  viewingCta: 'Request a live studio viewing',
  adminTitle: 'Raking-light photographs',
  adminHint:
    'Enable Raking Light for this artwork, then upload three genuine photographs taken under controlled low-angle lighting. Left, centre and right are three still photographs of this same work, not ordinary gallery images and not generated pictures. The storefront control appears only when the toggle is on and all three photographs are present.',
  adminToggle: 'Enable Raking Light',
  adminToggleHint:
    'Each artwork has its own switch. Turning this off hides the storefront control and keeps any photographs already uploaded.',
  adminDisabledNote:
    'Raking Light is off for this artwork. Upload slots stay hidden until you enable it. Photographs already uploaded are kept.',
  adminIncomplete: 'This set is incomplete. The storefront Raking light control stays hidden until this toggle is on and left, centre and right photographs are all registered.',
  adminComplete: 'This set is complete. Visitors will see Raking Light on the artwork page while the toggle is on.',
  adminSaveFirst: 'Save the artwork first, then enable Raking Light and upload photographs.',
  adminUploadSuccess: 'Photograph registered.',
  adminToggleOn: 'Raking Light is on for this artwork.',
  adminToggleOff: 'Raking Light is off. Uploaded photographs were kept.',
  adminWorking: 'Working…',
};

export const RAKING_LIGHT_POSITION_LABELS = {
  left: 'Left',
  center: 'Centre',
  right: 'Right',
};

export const RAKING_LIGHT_POSITION_HINTS = {
  left: 'A still photograph of this work taken with low-angle lighting from the left.',
  center: 'A still photograph of this work taken with low-angle lighting from the front (centre).',
  right: 'A still photograph of this work taken with low-angle lighting from the right.',
};

function isHttpUrl(value) {
  return /^https?:\/\//i.test(String(value || ''));
}

export function rakingLightSliderIndex(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 1;
  }
  return Math.max(0, Math.min(2, Math.round(numeric)));
}

export function clampRakingPosition(value, fallback = 1) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return Math.max(0, Math.min(2, numeric));
}

export function snapRakingPosition(position, { reducedMotion = false } = {}) {
  const clamped = clampRakingPosition(position);
  if (reducedMotion) {
    return rakingLightSliderIndex(clamped);
  }
  return clamped;
}

export function rakingLayerOpacities(position) {
  const p = clampRakingPosition(position);
  if (p <= 1) {
    return { left: 1 - p, center: p, right: 0 };
  }
  return { left: 0, center: 2 - p, right: p - 1 };
}

export function rakingVisibleAnglesForPosition(position) {
  const opacities = rakingLayerOpacities(position);
  return RAKING_LIGHT_ANGLES.filter((angle) => opacities[angle] > 0.02);
}

export function rakingPositionFromClientX(clientX, rect) {
  if (!rect || !(rect.width > 0)) {
    return 1;
  }
  return clampRakingPosition(((Number(clientX) - rect.left) / rect.width) * 2);
}

export function rakingPositionFromGamma(gamma) {
  const numeric = Number(gamma);
  if (!Number.isFinite(numeric)) {
    return null;
  }
  const clamped = Math.max(-45, Math.min(45, numeric));
  return clampRakingPosition((clamped + 45) / 45);
}

export function rakingLightAngleAtIndex(index) {
  return RAKING_LIGHT_ANGLES[rakingLightSliderIndex(index)];
}

export function rakingLightIndexForAngle(angle) {
  const index = RAKING_LIGHT_ANGLES.indexOf(angle);
  return index === -1 ? 1 : index;
}

export function adjacentRakingLightAngles(angle) {
  const index = rakingLightIndexForAngle(angle);
  return RAKING_LIGHT_ANGLES.filter((_, itemIndex) => Math.abs(itemIndex - index) === 1);
}

export function rakingLightVisibleAngles(angle) {
  const current = rakingLightAngleAtIndex(rakingLightIndexForAngle(angle));
  return [current, ...adjacentRakingLightAngles(current)];
}

export function rakingLightImageForAngle(payload, angle) {
  const image = payload?.images?.[angle];
  if (!image?.storagePath || isHttpUrl(image.storagePath)) {
    return null;
  }
  return image;
}

export function completeRakingLight(artwork) {
  const payload = artwork?.rakingLight;
  if (!payload || payload.enabled !== true || payload.available !== true) {
    return null;
  }
  const images = {
    left: rakingLightImageForAngle(payload, 'left'),
    center: rakingLightImageForAngle(payload, 'center'),
    right: rakingLightImageForAngle(payload, 'right'),
  };
  if (!images.left || !images.center || !images.right) {
    return null;
  }
  return {
    available: true,
    images,
  };
}

export function rakingLightAlt(artwork, angle) {
  const label = RAKING_LIGHT_POSITION_LABELS[angle] || angle;
  const title = artwork?.title ? ` of ${artwork.title}` : '';
  return `Photograph${title} taken under low-angle lighting from the ${label.toLowerCase()}`;
}

export function buildRakingLightStoragePath(artworkId, angle, fileName) {
  const safeName = String(fileName || 'image').replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${artworkId}/raking/${angle}-${Date.now()}-${safeName}`;
}

export function rakingLightPdpHref(artworkId) {
  if (!artworkId) {
    return null;
  }
  return `/artwork/${artworkId}#raking-light`;
}

export function adminRakingLightSlots(artwork) {
  const payload = artwork?.rakingLight;
  return {
    enabled: payload?.enabled === true,
    available: payload?.available === true,
    images: {
      left: rakingLightImageForAngle(payload, 'left'),
      center: rakingLightImageForAngle(payload, 'center'),
      right: rakingLightImageForAngle(payload, 'right'),
    },
  };
}
