(function () {
  'use strict';

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IS_MOBILE = window.matchMedia('(max-width: 600px)').matches;

  let weddingData = null;
  let countdownTimer = null;
  let petalInterval = null;
  let musicFadeRaf = null;
  let isMusicPlaying = false;

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    try {
      const response = await fetch('wedding-data.json', { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`Failed to load wedding-data.json (${response.status})`);
      }
      weddingData = await response.json();
    } catch (err) {
      console.error('Error loading wedding configuration:', err);
      return;
    }

    applyTheme(weddingData.theme);
    populateContent(weddingData);
    setupOpeningExperience(weddingData);
    setupSaveTheDate(weddingData);
    setupLocationActions(weddingData);
    setupMusicController(weddingData);
    startPetals();
  }

  /* ==========================================================================
     THEME & CONTENT POPULATION FROM JSON
     ========================================================================== */

  function applyTheme(theme) {
    if (!theme) return;
    const root = document.documentElement.style;
    if (theme.burgundy) root.setProperty('--burgundy', theme.burgundy);
    if (theme.deepWine) root.setProperty('--deep-wine', theme.deepWine);
    if (theme.champagneGold) root.setProperty('--champagne-gold', theme.champagneGold);
    if (theme.ivory) root.setProperty('--ivory', theme.ivory);
    if (theme.warmBeige) root.setProperty('--warm-beige', theme.warmBeige);
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    if (value && String(value).trim() !== '') {
      el.textContent = value;
    } else {
      el.classList.add('is-hidden');
    }
  }

  function populateContent(data) {
    // Meta
    if (data.meta?.pageTitle) document.title = data.meta.pageTitle;
    const descMeta = document.getElementById('page-description');
    if (descMeta && data.meta?.description) {
      descMeta.setAttribute('content', data.meta.description);
    }

    // Assets
    const assets = data.assets || {};
    const firstImg = document.getElementById('first-frame-img');
    const finalImg = document.getElementById('final-frame-img');
    const videoEl = document.getElementById('opening-video');
    const audioEl = document.getElementById('bg-music');

    if (firstImg && assets.firstFrameImage) firstImg.src = assets.firstFrameImage;
    if (finalImg && assets.finalFrameImage) finalImg.src = assets.finalFrameImage;
    if (videoEl && assets.openingVideo) videoEl.src = assets.openingVideo;
    const sectionBg = assets.sectionBackgroundImage || assets.backgroundImage;
    if (sectionBg) {
      document.documentElement.style.setProperty('--section-bg-image', `url("../${sectionBg}")`);
    }
    if (assets.backgroundImage) {
      document.documentElement.style.setProperty('--closing-bg-image', `url("../${assets.backgroundImage}")`);
    }
    [...new Set([sectionBg, assets.backgroundImage, assets.finalFrameImage].filter(Boolean))].forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
    if (audioEl && assets.music) audioEl.src = assets.music;

    // Section 1: Couple & Invitation
    const couple = data.couple || {};
    setText('bismillah-arabic', couple.bismillahArabic);
    setText('bismillah-english', couple.bismillahEnglish);
    setText('together-text', couple.togetherText);
    setText('groom-name', couple.groomName);
    setText('groom-parents', couple.groomParents);
    setText('bride-name', couple.brideName);
    setText('bride-parents', couple.brideParents);
    setText('invitation-message', couple.invitationMessage);
    setText('wedding-date-summary', couple.weddingDateSummary || data.wedding?.dateDisplay);

    // Section 2: Save The Date
    const wedding = data.wedding || {};
    setText('save-weekday', wedding.weekday);
    setText('save-date', wedding.dateDisplay);
    setText('save-time', wedding.nikahTime ? `Nikah at ${wedding.nikahTime}` : '');

    // Section 3: Wedding Functions Carousel
    renderFunctionsCarousel(data.functions || []);

    // Section 4: Our Story Gallery
    renderStoryGallery(data.story || []);

    // Section 5: Grand Reception
    const reception = data.reception || {};
    if (!reception.date && !reception.venue) {
      document.getElementById('section-reception')?.classList.add('is-hidden');
    } else {
      setText('reception-subtitle', reception.subtitle);
      setText('reception-title', reception.title || 'Grand Reception');
      const dateLine = [reception.weekday, reception.date].filter(Boolean).join(', ');
      setText('reception-date', dateLine);
      setText('reception-time', reception.time);
      setText('reception-venue', reception.venue);
      setText('reception-dress', reception.dressCode ? `Dress Code: ${reception.dressCode}` : '');
      setText('reception-note', reception.note);
    }

    // Section 6: Location
    const loc = data.location || {};
    setText('location-venue', loc.venueName);
    setText('location-address', loc.address);

    const mapWrap = document.getElementById('map-frame-wrap');
    const mapIframe = document.getElementById('location-map-iframe');
    if (loc.googleMapsEmbedUrl && mapIframe) {
      mapIframe.src = loc.googleMapsEmbedUrl;
    } else if (mapWrap) {
      mapWrap.classList.add('is-hidden');
    }

    const dirLink = document.getElementById('directions-link');
    if (dirLink) {
      if (loc.googleMapsUrl) {
        dirLink.href = loc.googleMapsUrl;
      } else {
        dirLink.classList.add('is-hidden');
      }
    }

    // Section 7: Closing
    const closing = data.closing || {};
    setText('closing-headline', closing.headline || "WE CAN'T WAIT TO CELEBRATE WITH YOU!");
    setText('closing-submessage', closing.subMessage);
    setText('closing-families', closing.familyNames);

    const waBtn = document.getElementById('whatsapp-rsvp-btn');
    if (waBtn && closing.whatsapp) {
      const cleanPhone = String(closing.whatsapp).replace(/[^\d]/g, '');
      const msg = encodeURIComponent(closing.whatsappMessage || 'Assalamu Alaikum! Confirming our RSVP.');
      waBtn.href = `https://wa.me/${cleanPhone}?text=${msg}`;
      waBtn.classList.remove('is-hidden');
    }

    // Credits (Made by STOVA MEDIA + WhatsApp)
    const credits = data.credits || {};
    const creditsWrap = document.getElementById('stova-credits');
    if (credits.madeByText || credits.whatsapp) {
      setText('stova-made-by', credits.madeByText);
      const stovaWaBtn = document.getElementById('stova-whatsapp-btn');
      const stovaWaLabel = document.getElementById('stova-whatsapp-label');
      if (stovaWaBtn && credits.whatsapp) {
        const cleanCreditPhone = String(credits.whatsapp).replace(/[^\d]/g, '');
        const creditMsg = encodeURIComponent(credits.whatsappMessage || 'Hello!');
        stovaWaBtn.href = `https://wa.me/${cleanCreditPhone}?text=${creditMsg}`;
        if (stovaWaLabel) {
          stovaWaLabel.textContent = credits.whatsappDisplay || credits.whatsapp;
        }
        stovaWaBtn.classList.remove('is-hidden');
      }
    } else if (creditsWrap) {
      creditsWrap.classList.add('is-hidden');
    }
  }

  /* ==========================================================================
     OPENING EXPERIENCE: TAP -> PLAY ONCE -> FREEZE FINAL FRAME -> REVEAL
     ========================================================================== */

  function setupOpeningExperience() {
    const stage = document.getElementById('envelope-stage');
    const tapOverlay = document.getElementById('tap-overlay');
    const video = document.getElementById('opening-video');
    const invitationOverlay = document.getElementById('invitation-overlay');
    const remainingSections = document.getElementById('remaining-sections');
    const musicToggle = document.getElementById('music-toggle');

    if (!stage || !tapOverlay || !video) return;

    let hasStarted = false;
    let hasRevealedText = false;
    let hasCompleted = false;

    function revealHeroText() {
      if (hasRevealedText) return;
      hasRevealedText = true;
      if (invitationOverlay) {
        invitationOverlay.classList.add('is-visible');
        invitationOverlay.setAttribute('aria-hidden', 'false');
      }
    }

    function finishOpening() {
      if (hasCompleted) return;
      hasCompleted = true;

      video.pause();
      stage.classList.remove('is-playing');
      stage.classList.add('is-opened');

      revealHeroText();

      document.body.classList.remove('is-locked');
      if (remainingSections) {
        remainingSections.classList.remove('is-locked-hidden');
      }

      if (musicToggle && weddingData?.assets?.music) {
        musicToggle.classList.remove('is-hidden');
      }

      setupScrollObservers();
      startPetals();
    }

    video.addEventListener('timeupdate', () => {
      if (
        hasStarted &&
        !hasRevealedText &&
        video.duration &&
        video.currentTime >= video.duration - 0.55
      ) {
        revealHeroText();
      }
    });

    tapOverlay.addEventListener('click', () => {
      if (hasStarted) return;
      hasStarted = true;

      tapOverlay.classList.add('is-dismissed');
      stage.classList.add('is-playing');

      // Start background music on guest interaction
      startMusicWithFadeIn();
      if (musicToggle && weddingData?.assets?.music) {
        musicToggle.classList.remove('is-hidden');
      }

      video.currentTime = 0;
      video.loop = false;
      video.controls = false;

      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn('Video playback failed, revealing invitation:', err);
          finishOpening();
        });
      }
    });

    video.addEventListener('ended', finishOpening, { once: true });
    video.addEventListener('error', () => {
      if (hasStarted) finishOpening();
    });
  }

  /* ==========================================================================
     SECTION 2: SAVE THE DATE — PULL TO REVEAL TASSEL, COUNTDOWN & CALENDAR
     ========================================================================== */

  function setupSaveTheDate(data) {
    const stage = document.getElementById('tassel-stage');
    const handle = document.getElementById('tassel-handle');
    const cord = document.getElementById('tassel-cord');
    const revealedCard = document.getElementById('revealed-date-card');
    const calBtn = document.getElementById('add-calendar-btn');

    if (data.wedding?.isoDateTime) {
      startCountdown(data.wedding.isoDateTime);
    }

    if (calBtn) {
      calBtn.addEventListener('click', () => downloadCalendarIcs(data));
    }

    if (!stage || !handle || !cord) return;

    let isRevealed = false;
    let isDragging = false;
    let startY = 0;
    let currentDeltaY = 0;

    const BASE_CORD_HEIGHT = 44;
    const REVEAL_THRESHOLD = 68;
    const TAP_THRESHOLD = 8;

    function reveal() {
      if (isRevealed) return;
      isRevealed = true;
      stage.classList.add('is-revealed');
      if (revealedCard) revealedCard.setAttribute('aria-hidden', 'false');
      triggerCelebrationBurst();
      burstPetals(24);
    }

    function resetTasselPosition() {
      handle.classList.remove('is-dragging');
      cord.style.height = `${BASE_CORD_HEIGHT}px`;
      handle.style.transform = 'translateX(-50%) translateY(0px)';
    }

    handle.addEventListener('pointerdown', (e) => {
      if (isRevealed) return;
      isDragging = true;
      startY = e.clientY;
      currentDeltaY = 0;
      handle.classList.add('is-dragging');
      handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener('pointermove', (e) => {
      if (!isDragging || isRevealed) return;
      const rawDelta = Math.max(0, e.clientY - startY);
      currentDeltaY = rawDelta;

      // Rubber-band resistance past threshold
      const resisted =
        rawDelta <= 90 ? rawDelta : 90 + (rawDelta - 90) * 0.32;

      cord.style.height = `${BASE_CORD_HEIGHT + resisted * 0.7}px`;
      handle.style.transform = `translateX(-50%) translateY(${resisted * 0.35}px)`;

      if (rawDelta >= REVEAL_THRESHOLD + 24) {
        isDragging = false;
        reveal();
      }
    });

    function endDrag() {
      if (!isDragging) return;
      isDragging = false;

      if (currentDeltaY >= REVEAL_THRESHOLD || currentDeltaY <= TAP_THRESHOLD) {
        reveal();
      } else {
        resetTasselPosition();
      }
    }

    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);

    handle.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        reveal();
      }
    });
  }

  function triggerCelebrationBurst() {
    if (REDUCED_MOTION) return;
    const layer = document.getElementById('celebration-layer');
    if (!layer) return;

    const colors = ['#D4AF70', '#F3DCA6', '#5B101C', '#E8B4BC', '#F8F0DF'];
    const count = IS_MOBILE ? 28 : 40;

    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      const isStar = i % 3 === 0;
      p.className = `celebration-particle ${isStar ? 'celebration-particle--star' : 'celebration-particle--ribbon'}`;

      const angle = (Math.PI * 2 * i) / count + randomBetween(-0.2, 0.2);
      const distance = randomBetween(75, 195);
      const bx = Math.cos(angle) * distance;
      const by = Math.sin(angle) * distance - randomBetween(10, 40);
      const size = isStar ? randomBetween(5, 9) : randomBetween(6, 11);

      p.style.width = `${size}px`;
      p.style.height = isStar ? `${size}px` : `${Math.round(size * 0.55)}px`;
      p.style.backgroundColor = colors[i % colors.length];
      p.style.setProperty('--bx', `${bx.toFixed(1)}px`);
      p.style.setProperty('--by', `${by.toFixed(1)}px`);
      p.style.setProperty('--brot', `${randomBetween(-320, 320).toFixed(0)}deg`);
      p.style.setProperty('--burst-duration', `${randomBetween(0.95, 1.55).toFixed(2)}s`);

      layer.appendChild(p);
      p.addEventListener('animationend', () => p.remove(), { once: true });
    }
  }

  function startCountdown(isoDate) {
    const targetMs = new Date(isoDate).getTime();
    if (Number.isNaN(targetMs)) return;

    const daysEl = document.getElementById('cd-days');
    const hoursEl = document.getElementById('cd-hours');
    const minsEl = document.getElementById('cd-mins');
    const secsEl = document.getElementById('cd-secs');

    function update() {
      const diff = Math.max(0, targetMs - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      if (daysEl) daysEl.textContent = String(days).padStart(2, '0');
      if (hoursEl) hoursEl.textContent = String(hours).padStart(2, '0');
      if (minsEl) minsEl.textContent = String(mins).padStart(2, '0');
      if (secsEl) secsEl.textContent = String(secs).padStart(2, '0');
    }

    update();
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = setInterval(update, 1000);
  }

  function formatIcsDate(date) {
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  }

  function downloadCalendarIcs(data) {
    const wedding = data.wedding || {};
    const startDate = new Date(wedding.isoDateTime || Date.now());
    const durationHours = Number(wedding.calendarDurationHours || 4);
    const endDate = new Date(startDate.getTime() + durationHours * 60 * 60 * 1000);

    const title = wedding.calendarTitle || `${data.couple?.groomName || ''} & ${data.couple?.brideName || ''} Wedding`;
    const desc = (wedding.calendarDescription || '').replace(/\n/g, '\\n');
    const location = [data.location?.venueName, data.location?.address].filter(Boolean).join(', ');

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Burgundy Floral Wedding//EN',
      'BEGIN:VEVENT',
      `DTSTART:${formatIcsDate(startDate)}`,
      `DTEND:${formatIcsDate(endDate)}`,
      `SUMMARY:${title}`,
      `DESCRIPTION:${desc}`,
      `LOCATION:${location}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'wedding-invitation.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /* ==========================================================================
     SECTION 3 & 4: DYNAMIC CAROUSELS (FUNCTIONS & STORY GALLERY)
     ========================================================================== */

  function renderFunctionsCarousel(functionsList) {
    const section = document.getElementById('section-functions');
    const track = document.getElementById('functions-track');
    const dots = document.getElementById('functions-dots');

    if (!functionsList.length) {
      section?.classList.add('is-hidden');
      return;
    }

    track.innerHTML = '';
    functionsList.forEach((fn) => {
      const slide = document.createElement('div');
      slide.className = 'carousel-slide';

      const card = document.createElement('div');
      card.className = 'luxury-panel function-card';

      const dateText = [fn.weekday, fn.date].filter(Boolean).join(' • ');
      const swatchColor = fn.themeColorHex || '#5B101C';

      card.innerHTML = `
        <div class="function-top">
          <h3 class="function-name">${escapeHtml(fn.name || '')}</h3>
          <p class="function-date">${escapeHtml(dateText)}</p>
          ${fn.time ? `<p class="function-time">${escapeHtml(fn.time)}</p>` : ''}
        </div>
        <div class="function-bottom">
          <div class="function-meta">
            ${fn.venue ? `<p><strong>Venue:</strong> ${escapeHtml(fn.venue)}</p>` : ''}
            ${fn.dressCode ? `<p><strong>Dress Code:</strong> ${escapeHtml(fn.dressCode)}</p>` : ''}
            ${
              fn.themeColor
                ? `<div><span class="theme-pill"><span class="theme-swatch" style="background-color:${escapeHtml(swatchColor)}"></span>Theme: ${escapeHtml(fn.themeColor)}</span></div>`
                : ''
            }
          </div>
          ${fn.note ? `<p class="function-note">${escapeHtml(fn.note)}</p>` : ''}
        </div>
      `;

      slide.appendChild(card);
      track.appendChild(slide);
    });

    createCarousel({
      viewport: document.getElementById('functions-viewport'),
      track,
      dotsContainer: dots,
      prevBtn: document.getElementById('functions-prev'),
      nextBtn: document.getElementById('functions-next'),
      total: functionsList.length
    });
  }

  function renderStoryGallery(storyList) {
    const section = document.getElementById('section-story');
    const track = document.getElementById('story-track');
    const dots = document.getElementById('story-dots');

    if (!storyList.length) {
      section?.classList.add('is-hidden');
      return;
    }

    track.innerHTML = '';
    storyList.forEach((item, idx) => {
      const slide = document.createElement('div');
      slide.className = 'carousel-slide';

      const card = document.createElement('div');
      card.className = 'luxury-panel story-card';
      card.innerHTML = `
        <div class="story-photo-wrap">
          <img class="story-photo" src="${escapeHtml(item.image || '')}" alt="${escapeHtml(item.subtitle || `Our story photo ${idx + 1}`)}" loading="lazy" />
        </div>
        ${item.subtitle ? `<p class="story-subtitle">${escapeHtml(item.subtitle)}</p>` : ''}
        ${item.caption ? `<p class="story-caption">${escapeHtml(item.caption)}</p>` : ''}
      `;

      slide.appendChild(card);
      track.appendChild(slide);
    });

    createCarousel({
      viewport: document.getElementById('story-viewport'),
      track,
      dotsContainer: dots,
      prevBtn: document.getElementById('story-prev'),
      nextBtn: document.getElementById('story-next'),
      total: storyList.length
    });
  }

  function createCarousel({ viewport, track, dotsContainer, prevBtn, nextBtn, total }) {
    if (!viewport || !track || total <= 0) return;

    let index = 0;
    const dots = [];

    if (dotsContainer) {
      dotsContainer.innerHTML = '';
      for (let i = 0; i < total; i++) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'carousel-dot';
        dot.setAttribute('aria-label', `Slide ${i + 1}`);
        dot.addEventListener('click', () => goTo(i));
        dotsContainer.appendChild(dot);
        dots.push(dot);
      }
    }

    function goTo(newIndex) {
      index = (newIndex + total) % total;
      track.style.transform = `translate3d(-${index * 100}%, 0, 0)`;
      dots.forEach((d, i) => d.classList.toggle('is-active', i === index));
    }

    prevBtn?.addEventListener('click', () => goTo(index - 1));
    nextBtn?.addEventListener('click', () => goTo(index + 1));

    // Touch / pointer swipe support
    let startX = 0;
    let swiping = false;

    viewport.addEventListener('pointerdown', (e) => {
      startX = e.clientX;
      swiping = true;
    });

    viewport.addEventListener('pointerup', (e) => {
      if (!swiping) return;
      swiping = false;
      const dx = e.clientX - startX;
      if (dx < -40) goTo(index + 1);
      else if (dx > 40) goTo(index - 1);
    });

    viewport.addEventListener('pointercancel', () => {
      swiping = false;
    });

    goTo(0);
  }

  /* ==========================================================================
     SECTION 6: COPY ADDRESS
     ========================================================================== */

  function setupLocationActions(data) {
    const copyBtn = document.getElementById('copy-address-btn');
    const feedback = document.getElementById('copy-feedback');
    if (!copyBtn) return;

    const fullAddress = [data.location?.venueName, data.location?.address]
      .filter(Boolean)
      .join(', ');

    if (!fullAddress) {
      copyBtn.classList.add('is-hidden');
      return;
    }

    copyBtn.addEventListener('click', async () => {
      let copied = false;
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(fullAddress);
          copied = true;
        } catch (_) {
          copied = false;
        }
      }

      if (!copied) {
        const temp = document.createElement('textarea');
        temp.value = fullAddress;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        try {
          copied = document.execCommand('copy');
        } catch (_) {
          copied = false;
        }
        document.body.removeChild(temp);
      }

      if (feedback) {
        feedback.textContent = copied
          ? 'Address copied to clipboard!'
          : 'Please copy the address above.';
        setTimeout(() => {
          feedback.textContent = '';
        }, 3000);
      }
    });
  }

  /* ==========================================================================
     BACKGROUND MUSIC WITH SMOOTH FADE-IN
     ========================================================================== */

  function setupMusicController() {
    const audio = document.getElementById('bg-music');
    const toggle = document.getElementById('music-toggle');
    if (!audio || !toggle) return;

    toggle.addEventListener('click', () => {
      if (!audio.src) return;
      if (isMusicPlaying) {
        fadeAudio(audio, 0, 450, () => {
          audio.pause();
        });
        isMusicPlaying = false;
        toggle.setAttribute('aria-pressed', 'false');
      } else {
        startMusicWithFadeIn();
      }
    });
  }

  function startMusicWithFadeIn() {
    const audio = document.getElementById('bg-music');
    const toggle = document.getElementById('music-toggle');
    if (!audio || !audio.src) return;

    audio.loop = true;
    audio.volume = 0;

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          isMusicPlaying = true;
          toggle?.setAttribute('aria-pressed', 'true');
          fadeAudio(audio, 0.55, 1800);
        })
        .catch(() => {
          isMusicPlaying = false;
          toggle?.setAttribute('aria-pressed', 'false');
        });
    }
  }

  function fadeAudio(audio, targetVolume, durationMs, onComplete) {
    if (musicFadeRaf) cancelAnimationFrame(musicFadeRaf);
    const startVolume = audio.volume;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min(1, (now - startTime) / durationMs);
      audio.volume = startVolume + (targetVolume - startVolume) * progress;
      if (progress < 1) {
        musicFadeRaf = requestAnimationFrame(step);
      } else if (onComplete) {
        onComplete();
      }
    }

    musicFadeRaf = requestAnimationFrame(step);
  }

  /* ==========================================================================
     FALLING FLOWER PETALS
     ========================================================================== */

  const PETAL_COLORS = [
    '#5B101C', // Burgundy
    '#7D1B2B', // Wine Rose
    '#E8B4BC', // Blush Pink
    '#F8F0DF', // Ivory
    '#D4AF70'  // Champagne Gold
  ];

  function startPetals() {
    if (REDUCED_MOTION) return;
    const container = document.getElementById('petals-container');
    if (!container) return;

    const maxActive = IS_MOBILE ? 10 : 15;
    const spawnMs = IS_MOBILE ? 850 : 600;

    // Initial gentle scatter
    for (let i = 0; i < 6; i++) {
      setTimeout(() => spawnPetal(container, maxActive), i * 220);
    }

    if (petalInterval) clearInterval(petalInterval);
    petalInterval = setInterval(() => {
      if (document.hidden) return;
      spawnPetal(container, maxActive);
    }, spawnMs);
  }

  function burstPetals(count) {
    if (REDUCED_MOTION) return;
    const container = document.getElementById('petals-container');
    if (!container) return;

    const cap = IS_MOBILE ? 36 : 52;
    for (let i = 0; i < count; i++) {
      setTimeout(() => spawnPetal(container, cap, true), i * 65);
    }
  }

  function spawnPetal(container, maxActive, isBurst = false) {
    if (container.childElementCount >= maxActive) return;

    const petal = document.createElement('span');
    petal.className = 'petal';

    const size = randomBetween(10, 20);
    const leftPct = randomBetween(2, 98);
    const fallDuration = isBurst ? randomBetween(5.5, 8.5) : randomBetween(7.5, 12.5);
    const swayDuration = randomBetween(2.6, 4.5);
    const driftX = randomBetween(-70, 70);
    const spinDeg = randomBetween(220, 480);
    const color = PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)];

    petal.style.left = `${leftPct}%`;
    petal.style.width = `${size}px`;
    petal.style.height = `${Math.round(size * 0.78)}px`;
    petal.style.setProperty('--fall-duration', `${fallDuration}s`);
    petal.style.setProperty('--sway-duration', `${swayDuration}s`);
    petal.style.setProperty('--drift-x', `${driftX}px`);
    petal.style.setProperty('--spin-deg', `${spinDeg}deg`);
    petal.style.setProperty('--petal-opacity', `${randomBetween(0.55, 0.78)}`);

    const shape = document.createElement('span');
    shape.className = 'petal-shape';
    shape.style.backgroundColor = color;
    petal.appendChild(shape);

    container.appendChild(petal);
    petal.addEventListener('animationend', () => petal.remove(), { once: true });
  }

  function randomBetween(min, max) {
    return Math.random() * (max - min) + min;
  }

  /* ==========================================================================
     SCROLL REVEAL OBSERVER & HELPERS
     ========================================================================== */

  function setupScrollObservers() {
    const sections = document.querySelectorAll('.card-section');
    if (!('IntersectionObserver' in window)) {
      sections.forEach((s) => s.classList.add('in-view'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );

    sections.forEach((section) => observer.observe(section));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
})();
