document.addEventListener('DOMContentLoaded', () => {

  // Intersection Observer for Scroll Animations
  const observerOptions = {
    threshold: 0.1,
    rootMargin: "0px 0px -50px 0px"
  };

  const scrollObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        
        // Trigger progress bars if it's the skills section
        if (entry.target.classList.contains('skills-container')) {
          const progressBars = entry.target.querySelectorAll('.progress-fill');
          progressBars.forEach(bar => {
            const width = bar.getAttribute('data-width');
            bar.style.width = width;
          });
        }
        
        scrollObserver.unobserve(entry.target);
      }
    });
  }, observerOptions);

  document.querySelectorAll('.animate-on-scroll').forEach(el => {
    scrollObserver.observe(el);
  });

  // 3D Tilt Effect on Glass Cards
  const cards = document.querySelectorAll('.glass-card');
  
  cards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left; // x position within the element
      const y = e.clientY - rect.top; // y position within the element
      
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      
      const rotateX = ((y - centerY) / centerY) * -10; // Max 10 deg rotation
      const rotateY = ((x - centerX) / centerX) * 10;
      
      card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
      card.style.transition = 'none';
      card.style.borderColor = 'rgba(46, 158, 247, 0.4)';
    });
    
    card.addEventListener('mouseleave', () => {
      card.style.transform = 'perspective(1000px) rotateX(0) rotateY(0) scale3d(1, 1, 1)';
      card.style.transition = 'transform 0.5s ease, border-color 0.5s ease, box-shadow 0.5s ease';
      card.style.borderColor = 'rgba(255, 255, 255, 0.05)';
    });
  });

  // Contact form — AJAX Formspree submission
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = contactForm.querySelector('button[type="submit"]');
      const status = document.getElementById('form-status');
      btn.disabled = true;
      btn.innerHTML = '<i class="ph-fill ph-paper-plane-right"></i> Sending…';
      status.textContent = '';
      status.className = 'form-status';
      try {
        const res = await fetch(contactForm.action, {
          method: 'POST',
          body: new FormData(contactForm),
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          status.textContent = "✓ Message sent! I'll get back to you soon.";
          status.className = 'form-status success';
          contactForm.reset();
        } else {
          throw new Error('non-ok');
        }
      } catch {
        status.textContent = 'Something went wrong. Email jegedetaiwo95@gmail.com directly.';
        status.className = 'form-status error';
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="ph-fill ph-paper-plane-right"></i> Send Message';
      }
    });
  }

});
