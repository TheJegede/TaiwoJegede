function openArchive() {
    if (location.hash === '#archive') document.getElementById('archive')?.setAttribute('open', '');
}
openArchive();
addEventListener('hashchange', openArchive);

const clock = document.querySelector('.ed-clock');
const localTime = new Intl.DateTimeFormat('en-US', { timeStyle: 'short', timeZone: 'America/Chicago' });
const tick = () => { if (clock) clock.textContent = localTime.format(new Date()); };
tick();
setInterval(tick, 30000);

for (const demo of document.querySelectorAll('.demo')) {
    const frames = [...demo.querySelectorAll('li')];
    const controls = document.createElement('nav');
    controls.setAttribute('aria-label', demo.querySelector('figcaption')?.textContent ?? 'Sample');
    const play = document.createElement('button');
    const steps = document.createElement('div');
    controls.append(steps, play);
    demo.append(controls);
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let current = 0;
    let timer = 0;

    /** @param {number} index */
    function select(index, playing = false) {
        clearTimeout(timer);
        timer = 0;
        if (index !== current) window.studioSound?.play('tick');
        current = index;
        frames.forEach((frame, i) => {
            frame.hidden = i !== index;
            steps.children[i].setAttribute('aria-pressed', String(i === index));
        });
        if (playing && index < frames.length - 1) {
            timer = setTimeout(() => select(index + 1, true), 3300);
        }
        play.textContent = still.matches ? 'Next' : timer ? 'Pause' : index === 0 ? 'Play' : index === frames.length - 1 ? 'Replay' : 'Resume';
    }

    for (const [i, frame] of frames.entries()) {
        const button = document.createElement('button');
        button.textContent = frame.querySelector('strong')?.textContent ?? 'Step';
        button.onclick = () => select(i);
        steps.append(button);
    }
    play.onclick = () => {
        if (still.matches) select((current + 1) % frames.length);
        else if (timer) select(current);
        else select(current === frames.length - 1 ? 0 : current, true);
    };
    still.onchange = () => select(current);
    select(0);
    demo.querySelector('ol')?.setAttribute('aria-live', 'polite');

}
