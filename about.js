// Editorial About page: local clock, timeline dots, and one-time workflow autoplay.
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

const clock = document.querySelector(".ed-clock");
const tick = () => { clock.textContent = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" }); };
tick(); setInterval(tick, 30000);

const reached = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("is-reached");
    reached.unobserve(entry.target);
}), { rootMargin: "0px 0px -45% 0px" });
document.querySelectorAll(".role").forEach((role) => reached.observe(role));

if (!still) {
    const autoplay = new IntersectionObserver((entries) => entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        autoplay.unobserve(entry.target);
        const play = entry.target.querySelector(".motion-play");
        if (play?.textContent.trim() === "Play workflow") play.click();
    }), { threshold: .7 });
    document.querySelectorAll(".motion-preview").forEach((preview) => autoplay.observe(preview));
}
