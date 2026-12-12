export class ApiClientError extends Error {
  constructor(message, { status = 0, details, payload, retryAfterSeconds = null } = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.details = details;
    this.payload = payload;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function parseRetryAfter(value, now = Date.now()) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const asNumber = Number(value);
  if (Number.isFinite(asNumber) && asNumber >= 0) {
    return Math.ceil(asNumber);
  }
  const asDate = Date.parse(String(value));
  if (Number.isNaN(asDate)) {
    return null;
  }
  return Math.max(0, Math.ceil((asDate - now) / 1000));
}

function headerValue(headers, name) {
  if (!headers) {
    return null;
  }
  if (typeof headers.get === 'function') {
    return headers.get(name);
  }
  const match = Object.keys(headers).find((key) => key.toLowerCase() === name.toLowerCase());
  return match ? headers[match] : null;
}

function joinUrl(baseUrl, path) {
  const base = String(baseUrl || '').replace(/\/$/, '');
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${base}${suffix}`;
}

async function readBody(response) {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

export function createApiClient({
  baseUrl,
  fetchImpl = globalThis.fetch,
  getAccessToken,
  onUnauthorized,
  timeoutMs = 20_000,
} = {}) {
  async function request(path, { method = 'GET', body, token, query, headers, signal } = {}) {
    const url = new URL(joinUrl(joinUrl(baseUrl, '/api/v1'), path));

    if (query) {
      Object.entries(query).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.set(key, String(value));
        }
      });
    }

    const accessToken = token ?? (typeof getAccessToken === 'function' ? await getAccessToken() : null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const abortFromCaller = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        controller.abort();
      } else {
        signal.addEventListener('abort', abortFromCaller, { once: true });
      }
    }

    try {
      const response = await fetchImpl(url, {
        method,
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const payload = await readBody(response);

      if (response.status === 401 && typeof onUnauthorized === 'function') {
        await onUnauthorized();
      }

      if (!response.ok || payload?.success === false) {
        const retryAfterSeconds = parseRetryAfter(headerValue(response.headers, 'retry-after'));
        const message = payload?.error?.message || `Request failed (${response.status})`;
        throw new ApiClientError(
          response.status === 429 && retryAfterSeconds !== null
            ? `${message}. Retry in ${retryAfterSeconds} seconds.`
            : message,
          {
            status: response.status,
            details: payload?.error?.details,
            payload,
            retryAfterSeconds,
          },
        );
      }

      if (path.startsWith('/health')) {
        return payload;
      }

      return payload?.data;
    } catch (error) {
      if (error instanceof ApiClientError) {
        throw error;
      }
      if (error?.name === 'AbortError') {
        if (signal?.aborted) {
          const cancelled = new ApiClientError('The request was cancelled.', { status: 0 });
          cancelled.aborted = true;
          throw cancelled;
        }
        throw new ApiClientError('The request timed out. Please retry.', { status: 0 });
      }
      throw new ApiClientError(error?.message || 'Network request failed.', { status: 0 });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener?.('abort', abortFromCaller);
    }
  }

  async function requestBlob(path, { method = 'GET', token, headers, signal } = {}) {
    const url = new URL(joinUrl(joinUrl(baseUrl, '/api/v1'), path));
    const accessToken = token ?? (typeof getAccessToken === 'function' ? await getAccessToken() : null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    if (signal?.aborted) {
      controller.abort();
    } else if (signal) {
      signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
    try {
      const response = await fetchImpl(url, {
        method,
        cache: 'no-store',
        headers: {
          Accept: 'application/pdf',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          ...headers,
        },
        signal: controller.signal,
      });
      if (!response.ok) {
        const payload = await readBody(response);
        throw new ApiClientError(payload?.error?.message || `Request failed (${response.status})`, {
          status: response.status,
          details: payload?.error?.details,
          payload,
        });
      }
      const disposition = headerValue(response.headers, 'content-disposition') || '';
      const fileNameMatch = /filename="([^"]+)"/i.exec(disposition);
      return {
        blob: await response.blob(),
        fileName: fileNameMatch?.[1] || 'art-nzuri-certificate.pdf',
      };
    } catch (error) {
      if (error instanceof ApiClientError) {
        throw error;
      }
      throw new ApiClientError(error?.message || 'Network request failed.', { status: 0 });
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    request,
    requestBlob,
    get: (path, options) => request(path, { ...options, method: 'GET' }),
    post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
    patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
    put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
    delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
  };
}

export function createArtApi(options = {}) {
  const client = createApiClient(options);

  return {
    client,
    health: () => client.get('/health'),
    listArtworks: (query, options) => client.get('/artworks', { query, ...options }),
    search: (query, options) => client.get('/search', { query, ...options }),
    getArtwork: (id, options) => client.get(`/artworks/${id}`, options),
    getArtworkMasterpieceStory: (id, options) => client.get(`/artworks/${id}/masterpiece-story`, options),
    listArtforms: (options) => client.get('/artforms', options),
    createArtform: (body, options) => client.post('/admin/artforms', body, options),
    adminArtforms: (options) => client.get('/admin/artforms', options),
    adminArtform: (id, options) => client.get(`/admin/artforms/${id}`, options),
    updateArtform: (id, body, options) => client.patch(`/admin/artforms/${id}`, body, options),
    listCategories: (options) => client.get('/categories', options),
    listCollections: (options) => client.get('/collections', options),
    getCollection: (id, options) => client.get(`/collections/${id}`, options),
    listBlogs: (query, options) => client.get('/blogs', { query, ...options }),
    getBlog: (slug, options) => client.get(`/blogs/${slug}`, options),
    listArtists: (query, options) => client.get('/artists', { query, ...options }),
    getArtist: (slug, options) => client.get(`/artists/${slug}`, options),
    getWhatsappEnquiry: (options) => client.get('/enquiry/whatsapp', options),
    getArtDnaDeck: (options) => client.get('/art-dna/deck', options),
    previewArtDna: (body, options) => client.post('/art-dna/preview', body, options),
    getMyArtDna: (options) => client.get('/art-dna/me', options),
    saveArtDna: (body, options) => client.put('/art-dna/me', body, options),
    mergeArtDna: (body, options) => client.post('/art-dna/me/merge', body, options),
    getCommissionOptions: (options) => client.get('/commissions/options', options),
    createCommissionRequest: (body, options) => client.post('/commissions', body, options),
    listMyCommissions: (options) => client.get('/commissions/mine', options),
    getMyCommission: (reference, options) => client.get(`/commissions/mine/${encodeURIComponent(reference)}`, options),
    adminCommissions: (query, options) => client.get('/admin/commissions', { query, ...options }),
    adminCommission: (id, options) => client.get(`/admin/commissions/${id}`, options),
    updateAdminCommission: (id, body, options) => client.patch(`/admin/commissions/${id}`, body, options),
    getViewingAvailability: (query, options) => client.get('/viewings/availability', { query, ...options }),
    createViewingBooking: (body, options) => client.post('/viewings/bookings', body, options),
    getViewingBooking: (reference, query, options) => client.get(`/viewings/bookings/${encodeURIComponent(reference)}`, { query, ...options }),
    cancelViewingBooking: (reference, body, options) => client.post(`/viewings/bookings/${encodeURIComponent(reference)}/cancel`, body, options),
    rescheduleViewingBooking: (reference, body, options) => client.post(`/viewings/bookings/${encodeURIComponent(reference)}/reschedule`, body, options),
    listMyViewings: (options) => client.get('/viewings/mine', options),
    getMyViewing: (reference, options) => client.get(`/viewings/mine/${encodeURIComponent(reference)}`, options),
    cancelMyViewing: (reference, body, options) => client.post(`/viewings/mine/${encodeURIComponent(reference)}/cancel`, body, options),
    rescheduleMyViewing: (reference, body, options) => client.post(`/viewings/mine/${encodeURIComponent(reference)}/reschedule`, body, options),
    adminViewingBookings: (query, options) => client.get('/admin/viewings/bookings', { query, ...options }),
    adminViewingBooking: (id, options) => client.get(`/admin/viewings/bookings/${id}`, options),
    approveViewingBooking: (id, options) => client.post(`/admin/viewings/bookings/${id}/approve`, undefined, options),
    rejectViewingBooking: (id, body, options) => client.post(`/admin/viewings/bookings/${id}/reject`, body, options),
    cancelAdminViewingBooking: (id, body, options) => client.post(`/admin/viewings/bookings/${id}/cancel`, body, options),
    rescheduleAdminViewingBooking: (id, body, options) => client.post(`/admin/viewings/bookings/${id}/reschedule`, body, options),
    completeViewingBooking: (id, options) => client.post(`/admin/viewings/bookings/${id}/complete`, undefined, options),
    adminViewingAvailability: (options) => client.get('/admin/viewings/availability', options),
    replaceViewingAvailability: (body, options) => client.put('/admin/viewings/availability', body, options),
    createViewingException: (body, options) => client.post('/admin/viewings/availability/exceptions', body, options),
    deleteViewingException: (id, options) => client.delete(`/admin/viewings/availability/exceptions/${id}`, options),
    viewingSalonCalendarConnect: (options) => client.get('/admin/viewings/calendar/connect', options),
    getHomepageHero: (options) => client.get('/homepage/hero', options),
    getHomepageFeaturedArtist: (options) => client.get('/homepage/featured-artist', options),
    getHomepageFaq: (options) => client.get('/homepage/faq', options),
    getSiteSettings: (options) => client.get('/settings/site', options),
    getMe: (options) => client.get('/auth/me', options),
    updateMe: (body, options) => client.patch('/auth/me', body, options),
    getCart: (options) => client.get('/cart', options),
    addCartItem: (artworkId, options) => client.post('/cart/items', { artworkId }, options),
    removeCartItem: (artworkId, options) => client.delete(`/cart/items/${artworkId}`, options),
    getWishlist: (options) => client.get('/wishlist', options),
    addWishlistItem: (artworkId, options) => client.post('/wishlist/items', { artworkId }, options),
    removeWishlistItem: (artworkId, options) => client.delete(`/wishlist/items/${artworkId}`, options),
    moveWishlistItemToCart: (artworkId, options) => client.post(`/wishlist/items/${artworkId}/move-to-cart`, undefined, options),
    listAddresses: (options) => client.get('/addresses', options),
    createAddress: (body, options) => client.post('/addresses', body, options),
    updateAddress: (id, body, options) => client.patch(`/addresses/${id}`, body, options),
    deleteAddress: (id, options) => client.delete(`/addresses/${id}`, options),
    checkout: (body, options) => client.post('/checkout', body, options),
    listOrders: (options) => client.get('/orders', options),
    getOrder: (id, options) => client.get(`/orders/${id}`, options),
    adminPing: (options) => client.get('/admin/ping', options),
    adminAdministrators: (options) => client.get('/admin/administrators', options),
    createAdminAdministrator: (body, options) => client.post('/admin/administrators', body, options),
    revokeAdminAdministrator: (id, options) => client.delete(`/admin/administrators/${id}`, options),
    adminWhatsappSettings: (options) => client.get('/admin/settings/whatsapp', options),
    updateAdminWhatsappSettings: (body, options) => client.put('/admin/settings/whatsapp', body, options),
    adminHomepageHeroSettings: (options) => client.get('/admin/settings/homepage-hero', options),
    updateAdminHomepageHeroSettings: (body, options) => client.put('/admin/settings/homepage-hero', body, options),
    adminHomepageFeaturedArtistSettings: (options) => client.get('/admin/settings/homepage-featured-artist', options),
    updateAdminHomepageFeaturedArtistSettings: (body, options) => client.put('/admin/settings/homepage-featured-artist', body, options),
    adminHomepageFaqSettings: (options) => client.get('/admin/settings/homepage-faq', options),
    updateAdminHomepageFaqSettings: (body, options) => client.put('/admin/settings/homepage-faq', body, options),
    adminSiteSettings: (options) => client.get('/admin/settings/site', options),
    updateAdminSiteSettings: (body, options) => client.put('/admin/settings/site', body, options),
    adminArtworkImageConstraints: (options) => client.get('/admin/storage/artwork-images', options),
    adminMetrics: (query, options) => client.get('/admin/metrics', { query, ...options }),
    adminArtworks: (query, options) => client.get('/admin/artworks', { query, ...options }),
    createArtwork: (body, options) => client.post('/admin/artworks', body, options),
    updateArtwork: (id, body, options) => client.patch(`/admin/artworks/${id}`, body, options),
    archiveArtwork: (id, options) => client.delete(`/admin/artworks/${id}`, options),
    deleteArtwork: (id, options) => client.delete(`/admin/artworks/${id}/permanent`, options),
    addArtworkImage: (id, body, options) => client.post(`/admin/artworks/${id}/images`, body, options),
    removeArtworkImage: (id, imageId, options) => client.delete(`/admin/artworks/${id}/images/${imageId}`, options),
    reorderArtworkImages: (id, body, options) => client.patch(`/admin/artworks/${id}/images/order`, body, options),
    updateArtworkRakingLightEnabled: (id, body, options) => client.patch(`/admin/artworks/${id}/raking-light`, body, options),
    upsertArtworkRakingImage: (id, angle, body, options) => client.put(`/admin/artworks/${id}/raking-light/${angle}`, body, options),
    removeArtworkRakingImage: (id, angle, options) => client.delete(`/admin/artworks/${id}/raking-light/${angle}`, options),
    replaceArtworkHandSigns: (id, body, options) => client.put(`/admin/artworks/${id}/hand-signs`, body, options),
    adminArtworkMasterpieceStory: (id, options) => client.get(`/admin/artworks/${id}/masterpiece-story`, options),
    saveArtworkMasterpieceStory: (id, body, options) => client.put(`/admin/artworks/${id}/masterpiece-story`, body, options),
    patchArtworkMasterpieceStory: (id, body, options) => client.patch(`/admin/artworks/${id}/masterpiece-story`, body, options),
    addArtworkMasterpieceStoryStep: (id, body, options) => client.post(`/admin/artworks/${id}/masterpiece-story/steps`, body, options),
    updateArtworkMasterpieceStoryStep: (id, stepId, body, options) => client.patch(`/admin/artworks/${id}/masterpiece-story/steps/${stepId}`, body, options),
    deleteArtworkMasterpieceStoryStep: (id, stepId, options) => client.delete(`/admin/artworks/${id}/masterpiece-story/steps/${stepId}`, options),
    reorderArtworkMasterpieceStorySteps: (id, body, options) => client.put(`/admin/artworks/${id}/masterpiece-story/steps/order`, body, options),
    addArtworkMedia: (id, body, options) => client.post(`/admin/artworks/${id}/media`, body, options),
    adminCategories: (options) => client.get('/admin/categories', options),
    adminCollections: (options) => client.get('/admin/collections', options),
    adminCollection: (id, options) => client.get(`/admin/collections/${id}`, options),
    createCollection: (body, options) => client.post('/admin/collections', body, options),
    updateCollection: (id, body, options) => client.patch(`/admin/collections/${id}`, body, options),
    replaceCollectionArtworks: (id, artworkIds, options) => client.put(`/admin/collections/${id}/artworks`, { artworkIds }, options),
    adminBlogs: (query, options) => client.get('/admin/blogs', { query, ...options }),
    adminBlog: (id, options) => client.get(`/admin/blogs/${id}`, options),
    createBlog: (body, options) => client.post('/admin/blogs', body, options),
    updateBlog: (id, body, options) => client.patch(`/admin/blogs/${id}`, body, options),
    deleteBlog: (id, options) => client.delete(`/admin/blogs/${id}`, options),
    replaceBlogArtworks: (id, artworkIds, options) => client.put(`/admin/blogs/${id}/artworks`, { artworkIds }, options),
    adminArtists: (query, options) => client.get('/admin/artists', { query, ...options }),
    adminArtist: (id, options) => client.get(`/admin/artists/${id}`, options),
    createArtist: (body, options) => client.post('/admin/artists', body, options),
    updateArtist: (id, body, options) => client.patch(`/admin/artists/${id}`, body, options),
    deleteArtist: (id, options) => client.delete(`/admin/artists/${id}`, options),
    adminCustomers: (query, options) => client.get('/admin/customers', { query, ...options }),
    adminCustomer: (id, options) => client.get(`/admin/customers/${id}`, options),
    adminOrders: (query, options) => client.get('/admin/orders', { query, ...options }),
    adminOrderShipments: (id, options) => client.get(`/admin/orders/${id}/shipments`, options),
    verifyCertificate: (publicNumber, options) => client.get(`/certificates/${encodeURIComponent(publicNumber)}`, options),
    adminArtworkCertificate: (id, options) => client.get(`/admin/artworks/${id}/certificate`, options),
    adminIssueArtworkCertificate: (id, options) => client.post(`/admin/artworks/${id}/certificate`, undefined, options),
    adminCertificate: (id, options) => client.get(`/admin/certificates/${id}`, options),
    adminCertificateEvents: (id, options) => client.get(`/admin/certificates/${id}/events`, options),
    adminRevokeCertificate: (id, body, options) => client.post(`/admin/certificates/${id}/revoke`, body, options),
    adminReissueCertificate: (id, options) => client.post(`/admin/certificates/${id}/reissue`, undefined, options),
    adminRetryCertificateDocument: (id, options) => client.post(`/admin/certificates/${id}/document`, undefined, options),
    adminDownloadCertificateDocument: (id, options) => client.requestBlob(`/admin/certificates/${id}/document`, options),
  };
}
