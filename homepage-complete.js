(() => {
    const feature = document.querySelector('.fc-feature');
    if (!feature) return;
    const slides = Array.from(feature.querySelectorAll('.fc-slide'));
    const counter = feature.querySelector('.fc-count');
    let current = 0;
    function move(direction) {
        slides[current].hidden = true;
        current = (current + direction + slides.length) % slides.length;
        slides[current].hidden = false;
        counter.textContent = String(current + 1).padStart(2, '0') + '/' + String(slides.length).padStart(2, '0');
    }
    feature.querySelectorAll('[data-move]').forEach(button => {
        button.addEventListener('click', () => move(Number(button.dataset.move)));
    });
    feature.addEventListener('keydown', event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
    });
    let start;
    feature.addEventListener('touchstart', event => {
        const touch = event.touches[0];
        start = event.touches.length === 1 ? [touch.clientX, touch.clientY] : null;
    }, {passive:true});
    feature.addEventListener('touchcancel', () => { start = null; });
    feature.addEventListener('touchend', event => {
        if (!start) return;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - start[0];
        const dy = touch.clientY - start[1];
        start = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) move(dx < 0 ? 1 : -1);
    }, {passive:true});

    // Demonstrate native validation without sending or storing visitor data.
    if (!document.body.classList.contains('firsov-studio-live')) {
        const form = document.querySelector('#fhp-contact form');
        const submit = form?.querySelector('input[type=submit]');
        if (submit) {
            const phone = form.querySelector('input[type=tel]');
            form.querySelectorAll('[aria-required=true]').forEach(field => { field.required = true; });
            phone?.addEventListener('input', () => phone.setCustomValidity(''));
            submit.type = 'button';
            submit.disabled = false;
            submit.value = 'Проверить форму';
            submit.addEventListener('click', () => {
                if (phone) {
                    const digits = phone.value.replace(/[^0-9]/g, '');
                    phone.setCustomValidity(digits.length < 7 || digits.length > 15 ? 'Проверьте номер телефона.' : '');
                }
                if (form.reportValidity()) {
                    document.querySelector('.fhp-form-status').textContent = 'Поля заполнены верно. Это демонстрация, заявка не отправлена.';
                }
            });
        }
    }

    // Only initialize when entering a layout. User toggles survive ordinary resizes.
    const desktop = window.matchMedia('(min-width:761px)');
    function setServiceDefaults() {
        document.querySelectorAll('.fc-service').forEach((section, index) => {
            section.open = desktop.matches || index === 0;
        });
    }
    setServiceDefaults();
    desktop.addEventListener('change', setServiceDefaults);
    const cards = document.querySelector('.fc-cards');
    const indicator = document.querySelector('.fc-progress i');
    cards.addEventListener('scroll', () => {
        const extent = cards.scrollWidth - cards.clientWidth;
        indicator.style.transform = 'translateX(' + (extent ? 200 * cards.scrollLeft / extent : 0) + '%)';
    }, {passive:true});
})();