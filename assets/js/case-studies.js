const prefersStaticWorkflow = window.matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll('.motion-preview').forEach(preview => {
  const frames = [...preview.querySelectorAll('.motion-frame')];
  const steps = [...preview.querySelectorAll('[data-step]')];
  const play = preview.querySelector('.motion-play');
  const playLabel = play.querySelector('span');
  const icon = play.querySelector('i');
  const title = preview.querySelector('.motion-panel-title > span').textContent;
  const status = preview.querySelector('.motion-status');
  const frameDurations = [1450, 1650, 1900];
  let current = 0;
  let timer = null;
  let playback = 'ready';

  function showFrame(next, animate = false) {
    current = next;
    frames.forEach((frame, index) => {
      frame.hidden = index !== current;
      frame.inert = frame.hidden;
      steps[index].setAttribute('aria-pressed', String(index === current));
    });
    if (animate && !prefersStaticWorkflow.matches) {
      frames[current].animate([{ opacity: .15 }, { opacity: 1 }], {
        duration: 200,
        easing: 'cubic-bezier(.16, 1, .3, 1)',
      });
      frames[current].querySelector('.motion-confirmation')?.animate(
        [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }],
        { duration: 450, easing: 'cubic-bezier(.16, 1, .3, 1)' },
      );
    }
  }

  function updatePlayButton() {
    const playing = playback === 'playing';
    let label = 'Play workflow';
    if (prefersStaticWorkflow.matches) label = 'Next step';
    else if (playing) label = 'Pause workflow';
    else if (playback === 'paused') label = 'Resume workflow';
    else if (playback === 'ended') label = 'Replay workflow';
    playLabel.textContent = label;
    play.setAttribute('aria-label', `${label} for ${title}`);
    icon.className = `ph ph-${prefersStaticWorkflow.matches ? 'arrow-right' : playing ? 'pause' : 'play'}`;
  }

  function stop(nextState) {
    window.clearTimeout(timer);
    timer = null;
    playback = nextState;
    updatePlayButton();
  }

  function scheduleNextFrame() {
    timer = window.setTimeout(() => {
      if (current === frames.length - 1) {
        stop('ended');
        status.textContent = `${title} workflow complete. ${steps[current].textContent}.`;
        return;
      }
      showFrame(current + 1, true);
      scheduleNextFrame();
    }, frameDurations[current]);
  }

  function selectStep(index) {
    stop('ready');
    showFrame(index);
    status.textContent = `${title}, ${steps[index].textContent}.`;
  }

  play.addEventListener('click', () => {
    if (prefersStaticWorkflow.matches) {
      selectStep((current + 1) % frames.length);
      return;
    }
    if (playback === 'playing') {
      stop('paused');
      return;
    }
    if (playback !== 'paused') showFrame(0, true);
    playback = 'playing';
    updatePlayButton();
    scheduleNextFrame();
  });

  steps.forEach((step, index) => step.addEventListener('click', () => selectStep(index)));
  prefersStaticWorkflow.addEventListener('change', () => stop('ready'));
  showFrame(0);
  updatePlayButton();
  preview.querySelector('.motion-controls').hidden = false;
});
