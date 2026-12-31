// IAMJARL marketing kit v1.43.0: generated from kit/stage.js, do not edit
// The first screen's scene (#147): when it runs, and the button that stops it.
//
//   .ij-stage            the hero with a scene behind its words
//   .ij-stage__live      the moving layer: a <canvas> the site draws, or a
//                        muted <video>. It fades in over the still
//   .ij-stage__toggle    the stop button, served hidden. Its words are the
//                        site's: data-stop and data-play
//
// The site owns the drawing. When its canvas is ready to draw, it listens for
// the two signals on the stage and then says so, in that order:
//
//   stage.addEventListener('ij-stage-start', () => …start drawing…);
//   stage.addEventListener('ij-stage-stop',  () => …stop, and silence any sound…);
//   canvas.dataset.ready = '';
//
// A canvas that never says so (no WebGL, a script that failed) leaves the still
// alone, with no button for something that doesn't move. Take data-ready away
// again, on a lost context, and the still comes back.
//
// It runs only on screen, in a visible tab and until the visitor stops it.
// Under "reduce motion" it starts as the still, and the button offers to play.
// No library, and the page never waits for it.

const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function stage(el) {
  const live = el.querySelector('.ij-stage__live');
  if (!live) return;
  const button = el.querySelector('.ij-stage__toggle');
  if (!button) {
    // It starts by itself and lasts, so it needs a way to stop (WCAG 2.2.2).
    console.error('ij-stage: a moving scene needs its .ij-stage__toggle; the still stays');
    return;
  }
  const video = live instanceof HTMLVideoElement;
  let seen = false, running = false, wanted = !reduce.matches;

  const sync = () => {
    const ready = video || live.hasAttribute('data-ready');
    const run = ready && wanted && seen && !document.hidden;
    button.hidden = !ready;
    button.dataset.does = wanted ? 'stop' : 'play';
    button.textContent = wanted ? button.dataset.stop || 'Stop the motion' : button.dataset.play || 'Play the motion';
    if (!ready) el.classList.remove('is-live');
    if (run === running) return;
    running = run;
    if (video && run) {
      live.muted = live.playsInline = true;
      // Refused, as in a phone's low power mode: the still stays, and a press may play it.
      // A pause while it loads also rejects, and is not a refusal.
      live.play().then(() => { if (running) el.classList.add('is-live'); },
        e => { if (running && e.name !== 'AbortError') { wanted = false; sync(); } });
    } else if (video) live.pause();
    else if (run) el.classList.add('is-live');
    el.dispatchEvent(new Event(run ? 'ij-stage-start' : 'ij-stage-stop'));
  };

  button.addEventListener('click', () => { wanted = !wanted; sync(); });
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', () => {
    wanted = !reduce.matches;
    sync();
    if (!wanted) el.classList.remove('is-live');
  });
  new IntersectionObserver(entries => { seen = entries.at(-1).isIntersecting; sync(); }).observe(el);
  new MutationObserver(sync).observe(live, { attributes: true, attributeFilter: ['data-ready'] });
}

document.querySelectorAll('.ij-stage').forEach(stage);
