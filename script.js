/* ============================================================
   Location QR Code Generator — Application Logic
   ============================================================ */

/* ---------- State ---------- */
const state = {
  lat: 12.9716,      // simulated default (Bangalore, India)
  lng: 77.5946,
  venue: "Priya & Karthik's Wedding",
  cta: "Scan for Directions",
  template: 'classic',   // classic | minimalist | festive | utility
  accent: '#c5a059',
  locationMode: 'query',
  locationQuery: "Priya & Karthik's Wedding"
};

/* ---------- Element refs ---------- */
const els = {
  venueSearch: document.getElementById('venue-search'),
  gpsBtn: document.getElementById('gps-btn'),
  latDisplay: document.getElementById('lat-display'),
  lngDisplay: document.getElementById('lng-display'),
  titleInput: document.getElementById('title-input'),
  ctaInput: document.getElementById('cta-input'),
  colorPicker: document.getElementById('color-picker'),
  tabs: document.querySelectorAll('.tab'),
  pin: document.getElementById('pin'),
  mapContainer: document.getElementById('map-container'),
  previewQr: document.getElementById('preview-qr'),
  previewTitle: document.getElementById('preview-title'),
  previewCta: document.getElementById('preview-cta'),
  qrCard: document.getElementById('qr-card'),
  downloadBtn: document.getElementById('download-btn'),
  shareBtn: document.getElementById('share-btn')
};

/* ---------- Helpers ---------- */
function fmtCoord(v) {
  return v.toFixed(6);
}

/* Build the universal Google Maps Directions URL.
   Works on iOS (opens Apple Maps with Google URL fallback) and Android
   (opens Google Maps turn-by-turn navigation). */
function directionsUrl() {
  if (state.locationMode === 'mapLink') {
    return state.locationQuery;
  }
  const destination = state.locationMode === 'coordinates'
    ? fmtCoord(state.lat) + ',' + fmtCoord(state.lng)
    : state.locationQuery || state.venue;
  return (
    'https://www.google.com/maps/dir/?api=1' +
    '&destination=' + encodeURIComponent(destination) +
    '&destination_placeholder=' + encodeURIComponent(state.venue)
  );
}

function parseMapCoordinates(value) {
  if (!value) return null;
  let decoded = value;
  try { decoded = decodeURIComponent(value); } catch (_) {}

  let match = decoded.match(/@(-?\d+(?:\.\d+)?)\,(-?\d+(?:\.\d+)?)/);
  if (!match) match = decoded.match(/[?&](?:q|query)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (!match) {
    const latMatch = decoded.match(/!3d(-?\d+(?:\.\d+)?)/);
    const lngMatch = decoded.match(/!4d(-?\d+(?:\.\d+)?)/);
    if (latMatch && lngMatch) match = [null, latMatch[1], lngMatch[1]];
  }
  if (!match) return null;

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) ||
      lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function setCoordinates(lat, lng) {
  state.lat = lat;
  state.lng = lng;
  state.locationMode = 'coordinates';
  updateCoordsDisplay();
}

function isQRCodeAvailable() {
  return typeof window.QRCode === 'function';
}

/* ---------- UI sync ---------- */
function updateCoordsDisplay() {
  els.latDisplay.textContent = 'Lat: ' + fmtCoord(state.lat);
  els.lngDisplay.textContent = 'Lng: ' + fmtCoord(state.lng);
}

function applyTemplate() {
  els.qrCard.className = 'qr-card ' + state.template;
}

function applyAccent() {
  // Persist accent on the card frame for templates that use it inline.
  const frame = els.qrCard.querySelector('.card-frame');
  if (state.template === 'classic') {
    frame.style.borderColor = state.accent;
  }
  document.documentElement.style.setProperty('--accent', state.accent);
}

function renderPreviewText() {
  els.previewTitle.textContent = state.venue;
  els.previewCta.textContent = state.cta;
}

/* ---------- QR Code ---------- */
let qrInstance = null;

function generateQR() {
  const url = directionsUrl();
  const target = els.previewQr;
  target.innerHTML = '';
  if (!isQRCodeAvailable()) {
    target.textContent = 'QR library unavailable';
    return;
  }

  if (qrInstance) {
    qrInstance.clear();
  }

  qrInstance = new QRCode(target, {
    text: url,
    width: 150,
    height: 150,
    colorDark: '#000000',
    colorLight: '#ffffff',
    correctLevel: QRCode.CorrectLevel.H  // high redundancy → stays scannable when printed
  });
}

/* Render a high-resolution QR image into an offscreen element, return its canvas */
function renderQRCanvas(size) {
  return new Promise((resolve) => {
    if (!isQRCodeAvailable()) {
      resolve(null);
      return;
    }
    const url = directionsUrl();
    const div = document.createElement('div');
    div.style.position = 'absolute';
    div.style.top = '-9999px';
    div.style.left = '-9999px';
    div.style.width = size + 'px';
    div.style.height = size + 'px';
    document.body.appendChild(div);

    new QRCode(div, {
      text: url,
      width: size,
      height: size,
      colorDark: '#000000',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.H
    });

    // qrcode.js draws a canvas synchronously; grab it
    const canvas = div.querySelector('canvas');
    if (canvas) {
      document.body.removeChild(div);
      resolve(canvas);
      return;
    }

    // Fallback: poll briefly in case the lib defers
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      const c = div.querySelector('canvas');
      if (c || attempts > 50) {
        clearInterval(timer);
        document.body.removeChild(div);
        resolve(c);
      }
    }, 20);
  });
}

/* ---------- High-res PNG export ---------- */
function drawWrappedCenteredText(ctx, text, x, centerY, maxWidth, maxLines, lineHeight) {
  const normalized = text.trim();
  const lines = [];
  let remaining = normalized;

  while (remaining && lines.length < maxLines) {
    if (ctx.measureText(remaining).width <= maxWidth) {
      lines.push(remaining);
      remaining = '';
      break;
    }

    let splitAt = remaining.length;
    for (let i = remaining.length - 1; i >= 0; i -= 1) {
      if (ctx.measureText(remaining.slice(0, i)).width <= maxWidth) {
        splitAt = i;
        break;
      }
    }

    let cut = remaining.slice(0, splitAt);
    const lastSpace = cut.lastIndexOf(' ');
    if (lastSpace > 0 && lines.length < maxLines - 1) {
      cut = cut.slice(0, lastSpace);
    }
    if (!cut) cut = remaining.slice(0, 1);
    lines.push(cut.trimEnd());
    remaining = remaining.slice(cut.length).trimStart();
  }

  if (remaining) {
    let last = lines[maxLines - 1] || '';
    while (last && ctx.measureText(last + '…').width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = last + '…';
  }

  const startY = centerY - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((lineText, index) => {
    ctx.fillText(lineText, x, startY + index * lineHeight);
  });
}

async function downloadPNG() {
  if (!isQRCodeAvailable()) {
    alert('The QR library could not be loaded. Reload the page and try again.');
    return;
  }
  const scale = 4;            // print-ready upscale
  const cardW = 300;
  const cardH = 420;
  const canvas = document.createElement('canvas');
  canvas.width = cardW * scale;
  canvas.height = cardH * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Card background
  ctx.fillStyle = '#faf9f6';
  ctx.fillRect(0, 0, cardW, cardH);

  // Frame
  const lineWidth = state.template === 'festive' ? 5 : state.template === 'classic' ? 3 : 2;
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = state.accent;
  ctx.strokeRect(lineWidth / 2, lineWidth / 2, cardW - lineWidth, cardH - lineWidth);

  // Title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = state.template === 'classic' ? '#5a4a2d' : '#2d2d2d';
  ctx.font = state.template === 'classic' ? 'bold 20px Georgia, serif' : 'bold 18px -apple-system, sans-serif';
  drawWrappedCenteredText(ctx, state.venue, cardW / 2, 96, 250, 2, 24);

  // QR code (high-res)
  const qrCanvas = await renderQRCanvas(560);
  if (!qrCanvas) {
    alert('The QR library could not be loaded. Reload the page and try again.');
    return;
  }
  const qrD = 150;
  const qrX = (cardW - qrD) / 2;
  const qrY = 178;
  ctx.drawImage(qrCanvas, qrX, qrY, qrD, qrD);

  // CTA
  ctx.fillStyle = '#2d2d2d';
  ctx.font = 'bold 15px -apple-system, sans-serif';
  drawWrappedCenteredText(ctx, state.cta, cardW / 2, 352, 250, 2, 18);

  // Subtitle
  ctx.fillStyle = '#8a8a8a';
  ctx.font = '12px -apple-system, sans-serif';
  ctx.fillText('Tap to open in Google Maps', cardW / 2, 374);

  const link = document.createElement('a');
  link.download = 'location-qr-print-ready.png';
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/* ---------- Share ---------- */
async function shareCard() {
  const url = directionsUrl();
  const message = state.venue + '\n' + state.cta + '\n\n' + url;

  // Prefer native share with the PNG attached
  if (navigator.share) {
    let file = null;
    let cancellation = false;
    try {
      const scale = 3;
      const canvas = document.createElement('canvas');
      canvas.width = 300 * scale;
      canvas.height = 420 * scale;
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.fillStyle = '#faf9f6';
      ctx.fillRect(0, 0, 300, 420);
      const lw = state.template === 'festive' ? 5 : state.template === 'classic' ? 3 : 2;
      ctx.lineWidth = lw;
      ctx.strokeStyle = state.accent;
      ctx.strokeRect(lw / 2, lw / 2, 300 - lw, 420 - lw);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = state.template === 'classic' ? '#5a4a2d' : '#2d2d2d';
      ctx.font = state.template === 'classic' ? 'bold 20px Georgia, serif' : 'bold 18px -apple-system, sans-serif';
      drawWrappedCenteredText(ctx, state.venue, 150, 96, 250, 2, 24);
      const qrCanvas = await renderQRCanvas(420);
      if (!qrCanvas) throw new Error('QR library unavailable');
      ctx.drawImage(qrCanvas, 75, 156, 150, 150);
      ctx.fillStyle = '#2d2d2d';
      ctx.font = 'bold 15px -apple-system, sans-serif';
      drawWrappedCenteredText(ctx, state.cta, 150, 328, 250, 2, 18);
      ctx.fillStyle = '#8a8a8a';
      ctx.font = '12px -apple-system, sans-serif';
      ctx.fillText('Tap to open in Google Maps', 150, 348);

      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      file = new File([blob], 'location-qr.png', { type: 'image/png' });

      const shareData = { title: state.venue, text: message, url: url };
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ ...shareData, files: [file] });
      } else {
        await navigator.share(shareData);
      }
      return;
    } catch (err) {
      cancellation = err && err.name === 'AbortError';
      if (cancellation) return;
      if (file) {
        try {
          await navigator.share({ title: state.venue, text: message, url: url });
          return;
        } catch (textError) {
          if (textError && textError.name === 'AbortError') return;
        }
      }
    }
  }

  // Fallback: copy the navigation link to clipboard
  try {
    await navigator.clipboard.writeText(url);
    els.shareBtn.textContent = '✅ Link Copied!';
    setTimeout(() => { els.shareBtn.textContent = '📱 Share via WhatsApp / Apps'; }, 1800);
  } catch (e) {
    alert('Copy this link and paste it in WhatsApp or any app:\n\n' + url);
  }
}

/* ---------- Map pin drag (simulated interactive map) ---------- */
function setupDrag() {
  const pin = els.pin;
  const container = els.mapContainer;
  let active = false;
  let startX = 0, startY = 0;
  let baseLeft = 0, baseTop = 0;
  let dragOriginLat = state.lat;
  let dragOriginLng = state.lng;
  let dragOriginPinCx = 0;
  let dragOriginPinCy = 0;

  function begin(e) {
    active = true;
    const pt = pointerPoint(e);
    startX = pt.x;
    startY = pt.y;
    baseLeft = pin.offsetLeft;
    baseTop = pin.offsetTop;
    dragOriginLat = state.lat;
    dragOriginLng = state.lng;
    dragOriginPinCx = baseLeft + 22;
    dragOriginPinCy = baseTop + 22;
    pin.classList.add('dragging');
    // stop other interactions while dragging
    e.preventDefault();
  }

  function move(e) {
    if (!active) return;
    e.preventDefault();
    const pt = pointerPoint(e);
    const dx = pt.x - startX;
    const dy = pt.y - startY;
    let left = baseLeft + dx;
    let top = baseTop + dy;

    // clamp pin inside map bounds (pin is 44×44)
    const maxL = container.clientWidth - 44;
    const maxT = container.clientHeight - 44;
    left = Math.max(0, Math.min(maxL, left));
    top = Math.max(0, Math.min(maxT, top));

    pin.style.left = left + 'px';
    pin.style.top = top + 'px';

    // Translate pixel offset relative to the location at drag start.
    const pinCx = left + 22;
    const pinCy = top + 22;
    // Approximate degrees per pixel at this simulated zoom
    const latDelta = (dragOriginPinCy - pinCy) * 0.000018;
    const lngDelta = (pinCx - dragOriginPinCx) * 0.000024;
    setCoordinates(dragOriginLat + latDelta, dragOriginLng + lngDelta);
    generateQR();
  }

  function end() {
    active = false;
    pin.classList.remove('dragging');
  }

  const pointerPoint = (e) => {
    if (e.touches && e.touches.length) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    return { x: e.clientX, y: e.clientY };
  };

  pin.addEventListener('mousedown', begin);
  pin.addEventListener('touchstart', begin, { passive: false });
  window.addEventListener('mousemove', move);
  window.addEventListener('touchmove', move, { passive: false });
  window.addEventListener('mouseup', end);
  window.addEventListener('touchend', end);
}

/* ---------- Input listeners ---------- */
function setupListeners() {
  // Venue search / title
  els.venueSearch.addEventListener('input', (e) => {
    const v = e.target.value.trim();
    if (!v) return;
    state.venue = v;
    const coordinates = parseMapCoordinates(v);
    if (coordinates) {
      setCoordinates(coordinates.lat, coordinates.lng);
      state.locationQuery = v;
      els.pin.style.left = ((els.mapContainer.clientWidth - 44) / 2) + 'px';
      els.pin.style.top = ((els.mapContainer.clientHeight - 44) / 2) + 'px';
    } else if (/^https?:\/\/(?:www\.)?(?:maps\.app\.goo\.gl|goo\.gl\/maps|google\.com\/maps|maps\.google\.com)\//i.test(v)) {
      state.locationMode = 'mapLink';
      state.locationQuery = v;
      updateCoordsDisplay();
    } else {
      state.locationMode = 'query';
      state.locationQuery = v;
      updateCoordsDisplay();
    }
    renderPreviewText();
    generateQR();
  });

  els.titleInput.addEventListener('input', (e) => {
    state.venue = e.target.value.trim() || state.venue;
    renderPreviewText();
    generateQR();
  });

  els.ctaInput.addEventListener('input', (e) => {
    state.cta = e.target.value.trim() || state.cta;
    renderPreviewText();
  });

  els.colorPicker.addEventListener('input', (e) => {
    state.accent = e.target.value;
    applyAccent();
    generateQR();
  });

  // Templates
  els.tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      els.tabs.forEach((t) => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      state.template = tab.dataset.template;
      applyTemplate();
      applyAccent();
      renderPreviewText();
      generateQR();
    });
  });

  // Real device GPS
  els.gpsBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by this browser.');
      return;
    }

    els.gpsBtn.textContent = '📍 Getting location…';
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoordinates(position.coords.latitude, position.coords.longitude);
        state.locationQuery = fmtCoord(state.lat) + ',' + fmtCoord(state.lng);
        const c = els.mapContainer;
        els.pin.style.left = ((c.clientWidth - 44) / 2) + 'px';
        els.pin.style.top = ((c.clientHeight - 44) / 2) + 'px';
        generateQR();
        els.gpsBtn.textContent = '📍 Location Set!';
        setTimeout(() => { els.gpsBtn.textContent = '📍 Use Current GPS'; }, 1500);
      },
      (error) => {
        const messages = {
          1: 'Location permission was denied.',
          2: 'Your location could not be determined.',
          3: 'Location request timed out.'
        };
        alert(messages[error.code] || 'Could not access your location.');
        els.gpsBtn.textContent = '📍 Use Current GPS';
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  });

  els.downloadBtn.addEventListener('click', downloadPNG);
  els.shareBtn.addEventListener('click', shareCard);
}

/* ---------- Boot ---------- */
function init() {
  updateCoordsDisplay();
  applyTemplate();
  applyAccent();
  renderPreviewText();
  generateQR();
  setupDrag();
  setupListeners();
}

init();
