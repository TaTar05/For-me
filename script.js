(() => {
  const homeScreen = document.getElementById('homeScreen');
  const successScreen = document.getElementById('successScreen');
  const sadScreen = document.getElementById('sadScreen');
  const likeButton = document.getElementById('likeButton');
  const likeButtonText = document.getElementById('likeButtonText');
  const dislikeButton = document.getElementById('dislikeButton');
  const restartButton = document.getElementById('restartButton');
  const teaseMessage = document.getElementById('teaseMessage');
  const teaseText = document.getElementById('teaseText');
  const heartRain = document.getElementById('heartRain');
  const sparkleField = document.getElementById('sparkleField');
  const burstField = document.getElementById('burstField');
  const musicStatus = document.getElementById('musicStatus');
  const playPauseButton = document.getElementById('playPauseButton');
  const playPauseIcon = document.getElementById('playPauseIcon');
  const muteButton = document.getElementById('muteButton');
  const muteIcon = document.getElementById('muteIcon');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const teaseMessages = [
    'แน่ใจนะว่าจะกดเรา 😳',
    'อุ๊ย! เกือบโดนแล้ว',
    'จับเราให้ได้ก่อนสิ 555',
    'อีกนิดเดียวเองงง',
    'โอเค ๆ ยอมแล้วก็ได้ 🥺'
  ];

  let dodgeCount = 0;
  let musicContext;
  let musicMaster;
  let musicTimer;
  let musicStep = 0;
  let isMuted = false;
  let musicPlaying = false;
  let particleTimer;
  let likeButtonPlaceholder;

  function showScreen(screen) {
    if (screen !== homeScreen) restoreLikeButtonToHome();
    [homeScreen, successScreen, sadScreen].forEach((item) => {
      item.hidden = item !== screen;
      item.classList.toggle('screen--active', item === screen);
    });
    const isSuccess = screen === successScreen;
    document.body.classList.toggle('is-love-mode', isSuccess);
    document.querySelector('meta[name="theme-color"]').content = isSuccess ? '#1a111c' : '#100d18';
  }

  function restoreLikeButtonToHome() {
    if (!likeButtonPlaceholder || !likeButtonPlaceholder.parentNode) return;
    likeButtonPlaceholder.parentNode.insertBefore(likeButton, likeButtonPlaceholder);
    likeButtonPlaceholder.remove();
    likeButtonPlaceholder = undefined;
    likeButton.classList.remove('is-escaping');
    likeButton.style.left = '';
    likeButton.style.top = '';
    likeButton.style.position = '';
  }

  function updateTease(message) {
    teaseText.textContent = message;
    teaseMessage.classList.remove('is-teasing');
    void teaseMessage.offsetWidth;
    teaseMessage.classList.add('is-teasing');
  }

  function boundsFor(button) {
    const rect = button.getBoundingClientRect();
    const padding = 12;
    return {
      width: rect.width,
      height: rect.height,
      minX: padding,
      minY: padding,
      maxX: Math.max(padding, window.innerWidth - rect.width - padding),
      maxY: Math.max(padding, window.innerHeight - rect.height - padding)
    };
  }

  function overlaps(rect, other, gap) {
    return rect.left < other.right + gap &&
      rect.right > other.left - gap &&
      rect.top < other.bottom + gap &&
      rect.bottom > other.top - gap;
  }

  function choosePosition(button, fromRect) {
    const bounds = boundsFor(button);
    const noButtonRect = dislikeButton.getBoundingClientRect();
    const cardRect = document.querySelector('.question-card').getBoundingClientRect();
    const safeRects = [noButtonRect, cardRect];
    let position;
    const crossesNoButton = (candidate) => Array.from({ length: 16 }, (_, index) => {
      const progress = (index + 1) / 16;
      const step = {
        left: fromRect.left + (candidate.left - fromRect.left) * progress,
        top: fromRect.top + (candidate.top - fromRect.top) * progress
      };
      step.right = step.left + bounds.width;
      step.bottom = step.top + bounds.height;
      return overlaps(step, noButtonRect, 0);
    }).some(Boolean);

    for (let attempt = 0; attempt < 30; attempt += 1) {
      const candidate = {
        left: bounds.minX + Math.random() * (bounds.maxX - bounds.minX),
        top: bounds.minY + Math.random() * (bounds.maxY - bounds.minY),
        right: 0,
        bottom: 0
      };
      candidate.right = candidate.left + bounds.width;
      candidate.bottom = candidate.top + bounds.height;
      if (!crossesNoButton(candidate) && !safeRects.some((rect) => overlaps(candidate, rect, 12))) {
        position = { x: candidate.left, y: candidate.top };
        break;
      }
    }

    if (position) return position;
    const corners = [
      { x: bounds.minX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.minY },
      { x: bounds.minX, y: bounds.maxY },
      { x: bounds.maxX, y: bounds.maxY }
    ];
    const isSafeDestination = (point) => {
      const candidate = { left: point.x, top: point.y, right: point.x + bounds.width, bottom: point.y + bounds.height };
      return !crossesNoButton(candidate) && !safeRects.some((rect) => overlaps(candidate, rect, 12));
    };
    const fallback = corners.find(isSafeDestination);
    if (fallback) return fallback;

    for (let row = 0; row <= 20; row += 1) {
      for (let column = 0; column <= 20; column += 1) {
        const point = {
          x: bounds.minX + (bounds.maxX - bounds.minX) * column / 20,
          y: bounds.minY + (bounds.maxY - bounds.minY) * row / 20
        };
        if (isSafeDestination(point)) return point;
      }
    }

    return { x: bounds.minX, y: bounds.minY };
  }

  function resetLikeButton() {
    likeButton.classList.remove('is-escaping');
    likeButton.style.left = '';
    likeButton.style.top = '';
    likeButton.style.position = '';
    likeButton.style.transition = '';
    likeButtonText.textContent = 'ชอบ';
    likeButton.querySelector('.button-icon').textContent = '💜';
    likeButton.setAttribute('aria-label', 'ชอบ');
    likeButton.disabled = false;
  }

  function dodgeLikeButton() {
    if (dodgeCount >= teaseMessages.length || !homeScreen.classList.contains('screen--active')) return;

    dodgeCount += 1;
    updateTease(teaseMessages[dodgeCount - 1]);
    const fromRect = likeButton.getBoundingClientRect();
    if (!likeButtonPlaceholder) {
      likeButtonPlaceholder = document.createComment('like button position');
      likeButton.parentNode.insertBefore(likeButtonPlaceholder, likeButton);
      document.body.appendChild(likeButton);
    }
    likeButton.classList.add('is-escaping');
    likeButton.style.position = 'fixed';
    likeButton.style.transition = 'none';
    likeButton.style.left = `${fromRect.left}px`;
    likeButton.style.top = `${fromRect.top}px`;
    void likeButton.offsetWidth;
    likeButton.style.transition = '';
    const position = choosePosition(likeButton, fromRect);
    window.requestAnimationFrame(() => {
      likeButton.style.left = `${position.x}px`;
      likeButton.style.top = `${position.y}px`;
    });

    if (dodgeCount === teaseMessages.length) {
      likeButtonText.textContent = 'ยอมแล้วก็ได้ 💗';
      likeButton.querySelector('.button-icon').textContent = '';
      likeButton.setAttribute('aria-label', 'ยอมแล้วก็ได้');
      window.setTimeout(() => {
        if (dodgeCount !== teaseMessages.length || !homeScreen.classList.contains('screen--active')) return;
        restoreLikeButtonToHome();
        likeButton.focus({ preventScroll: true });
      }, 520);
    }
  }

  function onLikePointerEnter(event) {
    if (event.pointerType === 'mouse') dodgeLikeButton();
  }

  function onLikePointerDown(event) {
    if (event.pointerType === 'touch' && dodgeCount < teaseMessages.length) {
      event.preventDefault();
      dodgeLikeButton();
    }
  }

  likeButton.addEventListener('pointerenter', onLikePointerEnter);
  likeButton.addEventListener('pointerdown', onLikePointerDown);
  likeButton.addEventListener('click', (event) => {
    if (dodgeCount < teaseMessages.length) {
      event.preventDefault();
      dodgeLikeButton();
      return;
    }
    showScreen(successScreen);
    startSuccessEffects();
    startMusic();
  });

  dislikeButton.addEventListener('click', () => showScreen(sadScreen));

  restartButton.addEventListener('click', () => {
    stopMusic();
    dodgeCount = 0;
    resetLikeButton();
    updateTease('เลือกคำตอบดีๆ');
    showScreen(homeScreen);
    stopSuccessEffects();
  });

  window.addEventListener('resize', () => {
    if (!likeButton.classList.contains('is-escaping')) return;
    const fromRect = likeButton.getBoundingClientRect();
    const position = choosePosition(likeButton, fromRect);
    likeButton.style.transition = 'none';
    likeButton.style.left = `${position.x}px`;
    likeButton.style.top = `${position.y}px`;
    void likeButton.offsetWidth;
    likeButton.style.transition = '';
  });

  function createHeart() {
    if (reducedMotion.matches || document.hidden) return;
    const activeScreen = successScreen.classList.contains('screen--active')
      ? 'success'
      : sadScreen.classList.contains('screen--active') ? 'sad' : 'home';
    const heart = document.createElement('span');
    const size = 12 + Math.random() * (activeScreen === 'success' ? 20 : 13);
    heart.className = `heart-particle${activeScreen === 'home' ? '' : ` heart-particle--${activeScreen}`}`;
    heart.textContent = activeScreen === 'sad'
      ? (Math.random() > .42 ? '💔' : '♡')
      : (Math.random() > .5 ? '♥' : '♡');
    heart.style.left = `${Math.random() * 100}%`;
    heart.style.fontSize = `${size}px`;
    heart.style.setProperty('--drift', `${Math.round(Math.random() * 130 - 65)}px`);
    heart.style.setProperty('--spin', `${Math.round(Math.random() * 300 - 150)}deg`);
    heart.style.setProperty('--particle-opacity', `${.28 + Math.random() * .42}`);
    heart.style.animationDuration = `${6 + Math.random() * 6}s`;
    heartRain.appendChild(heart);
    window.setTimeout(() => heart.remove(), 13000);
  }

  function createFloatingHeart() {
    if (reducedMotion.matches) return;
    const heart = document.createElement('span');
    heart.className = 'floating-heart';
    heart.textContent = Math.random() > .45 ? '♡' : '♥';
    heart.style.left = `${Math.random() * 100}%`;
    heart.style.fontSize = `${15 + Math.random() * 20}px`;
    heart.style.animationDuration = `${7 + Math.random() * 4}s`;
    heartRain.appendChild(heart);
    window.setTimeout(() => heart.remove(), 12000);
  }

  function createSparkles() {
    if (reducedMotion.matches) return;
    sparkleField.replaceChildren();
    for (let i = 0; i < 13; i += 1) {
      const sparkle = document.createElement('span');
      sparkle.className = 'sparkle';
      sparkle.textContent = i % 3 === 0 ? '✦' : '✧';
      sparkle.style.left = `${Math.random() * 100}%`;
      sparkle.style.top = `${Math.random() * 100}%`;
      sparkle.style.fontSize = `${10 + Math.random() * 15}px`;
      sparkle.style.animationDuration = `${1.6 + Math.random() * 2.5}s`;
      sparkle.style.animationDelay = `${Math.random() * 2}s`;
      sparkleField.appendChild(sparkle);
    }
  }

  function createHeartBurst() {
    if (reducedMotion.matches) return;
    const iconRect = document.querySelector('.result-icon--success').getBoundingClientRect();
    const centerX = iconRect.left + iconRect.width / 2;
    const centerY = iconRect.top + iconRect.height / 2;
    const particleCount = 32;

    for (let index = 0; index < particleCount; index += 1) {
      const particle = document.createElement('span');
      const angle = (Math.PI * 2 * index / particleCount) + (Math.random() - .5) * .22;
      const distance = 115 + Math.random() * Math.min(190, window.innerWidth * .25);
      particle.className = 'heart-burst-particle';
      particle.textContent = Math.random() > .35 ? '♥' : '♡';
      particle.style.left = `${centerX}px`;
      particle.style.top = `${centerY}px`;
      particle.style.fontSize = `${14 + Math.random() * 18}px`;
      particle.style.setProperty('--burst-x', `${Math.cos(angle) * distance}px`);
      particle.style.setProperty('--burst-y', `${Math.sin(angle) * distance}px`);
      particle.style.setProperty('--burst-spin', `${Math.round(Math.random() * 100 - 50)}deg`);
      particle.style.animationDelay = `${Math.random() * 100}ms`;
      burstField.appendChild(particle);
      window.setTimeout(() => particle.remove(), 1500);
    }
  }

  function startSuccessEffects() {
    createSparkles();
    createHeartBurst();
    if (particleTimer) window.clearInterval(particleTimer);
    particleTimer = window.setInterval(createFloatingHeart, 420);
    for (let i = 0; i < 15; i += 1) {
      window.setTimeout(createHeart, i * 95);
      window.setTimeout(createFloatingHeart, i * 180);
    }
  }

  function stopSuccessEffects() {
    if (particleTimer) window.clearInterval(particleTimer);
    particleTimer = undefined;
    sparkleField.replaceChildren();
    burstField.replaceChildren();
    heartRain.querySelectorAll('.floating-heart').forEach((heart) => heart.remove());
  }

  function playTone(frequency, startTime, duration, volume, type) {
    if (!musicContext || !musicMaster) return;
    const oscillator = musicContext.createOscillator();
    const gain = musicContext.createGain();
    const lowpass = musicContext.createBiquadFilter();
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, startTime);
    if (type === 'triangle') {
      oscillator.frequency.setValueAtTime(frequency * 1.08, startTime);
      oscillator.frequency.exponentialRampToValueAtTime(frequency, startTime + .12);
    }
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(type === 'triangle' ? 1800 : 2800, startTime);
    gain.gain.setValueAtTime(.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + (type === 'sine' ? .06 : .012));
    gain.gain.exponentialRampToValueAtTime(volume * .32, startTime + Math.min(.13, duration * .4));
    gain.gain.exponentialRampToValueAtTime(.0001, startTime + duration);
    oscillator.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(musicMaster);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + .04);
  }

  function scheduleMusicStep() {
    if (!musicPlaying || !musicContext) return;
    const now = musicContext.currentTime;
    const melody = [
      74, 81, 78, 81, 76, 83, 81, 78,
      78, 85, 83, 81, 79, 83, 81, 79,
      74, 78, 81, 86, 85, 81, 78, 76,
      79, 83, 86, 83, 81, 78, 76, 74
    ];
    const chords = [
      [146.83, 220, 293.66, 369.99],
      [110, 164.81, 220, 277.18],
      [123.47, 185, 246.94, 293.66],
      [98, 146.83, 196, 246.94],
      [146.83, 220, 293.66, 369.99],
      [110, 164.81, 220, 277.18],
      [98, 146.83, 196, 246.94],
      [110, 164.81, 220, 277.18]
    ];
    const step = musicStep % melody.length;
    const chord = chords[Math.floor(step / 4)];
    const melodyFrequency = 440 * Math.pow(2, (melody[step] - 69) / 12);

    playTone(melodyFrequency, now, .25, .055, 'triangle');
    playTone(melodyFrequency * 2, now, .16, .009, 'sine');
    if (step % 4 === 0) {
      playTone(chord[0] / 2, now, .42, .025, 'sine');
    }
    if (step % 4 === 0) {
      chord.slice(1).forEach((frequency, index) => {
        playTone(frequency, now + index * .045, 1.05, .01, 'sine');
      });
    }
    musicStep = (musicStep + 1) % melody.length;
  }

  async function startProceduralMusic() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
      musicStatus.textContent = 'เบราว์เซอร์นี้ไม่รองรับเพลงบรรเลง';
      musicPlaying = false;
      updateMusicControls();
      return;
    }
    if (!musicContext) {
      musicContext = new AudioContext();
      musicMaster = musicContext.createGain();
      musicMaster.gain.value = .55;
      musicMaster.connect(musicContext.destination);
    }
    await musicContext.resume();
    musicPlaying = true;
    musicStatus.textContent = 'ทำนองใหม่ต้นฉบับ · cotton candy confession';
    scheduleMusicStep();
    musicTimer = window.setInterval(scheduleMusicStep, 320);
    updateMusicControls();
  }

  async function startMusic() {
    if (musicPlaying || isMuted) return;
    await startProceduralMusic();
  }

  function stopMusic() {
    if (musicTimer) window.clearInterval(musicTimer);
    musicTimer = undefined;
    musicPlaying = false;
    if (musicContext && musicContext.state !== 'closed') musicContext.suspend();
    musicStatus.textContent = 'แตะปุ่มเล่นเพื่อฟังเพลง';
    updateMusicControls();
  }

  async function resumeMusic() {
    await startProceduralMusic();
    updateMusicControls();
  }

  function updateMusicControls() {
    playPauseIcon.textContent = musicPlaying ? 'Ⅱ' : '▶';
    playPauseButton.setAttribute('aria-label', musicPlaying ? 'หยุดเพลง' : 'เล่นเพลง');
    muteIcon.textContent = isMuted ? '⊘' : '♫';
    muteButton.setAttribute('aria-label', isMuted ? 'เปิดเสียง' : 'ปิดเสียง');
    if (musicMaster && musicContext) {
      musicMaster.gain.setTargetAtTime(isMuted ? 0 : .55, musicContext.currentTime, .04);
    }
  }

  playPauseButton.addEventListener('click', () => {
    if (musicPlaying) stopMusic();
    else resumeMusic();
  });

  muteButton.addEventListener('click', () => {
    isMuted = !isMuted;
    updateMusicControls();
  });

  reducedMotion.addEventListener?.('change', () => {
    if (reducedMotion.matches) stopSuccessEffects();
  });
  window.setInterval(createHeart, 850);
  updateMusicControls();
})();
