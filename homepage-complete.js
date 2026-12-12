(() => {
    const feature = document.querySelector('.fc-feature');
    if (!feature) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function startRotation(section, controls, advance, liveRegion) {
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'fc-autoplay-toggle';
        controls.append(toggle);

        let enabled = !reducedMotion.matches;
        let visible = false;
        let hovered = false;
        let interacting = false;
        let timer;

        function schedule() {
            clearTimeout(timer);
            if (!enabled || !visible || document.hidden || hovered || interacting ||
                section.contains(document.activeElement)) {
                if (liveRegion) liveRegion.setAttribute('aria-live', 'polite');
                return;
            }
            if (liveRegion) liveRegion.setAttribute('aria-live', 'off');
            timer = setTimeout(() => {
                advance();
                schedule();
            }, 6000);
        }

        function updateControl() {
            toggle.dataset.playing = String(enabled);
            const label = enabled ? 'Приостановить автопрокрутку' : 'Включить автопрокрутку';
            toggle.setAttribute('aria-label', label);
            toggle.title = label;
            schedule();
        }

        toggle.addEventListener('click', () => {
            enabled = !enabled;
            updateControl();
        });
        section.addEventListener('pointerenter', event => {
            if (event.pointerType === 'mouse') hovered = true;
            schedule();
        });
        section.addEventListener('pointerleave', () => {
            hovered = false;
            schedule();
        });
        section.addEventListener('pointerdown', () => {
            interacting = true;
            schedule();
        });
        function endInteraction() {
            if (!interacting) return;
            interacting = false;
            schedule();
        }
        window.addEventListener('pointerup', endInteraction);
        window.addEventListener('pointercancel', endInteraction);
        section.addEventListener('focusin', schedule);
        section.addEventListener('focusout', () => queueMicrotask(schedule));
        document.addEventListener('visibilitychange', schedule);
        reducedMotion.addEventListener('change', () => {
            enabled = !reducedMotion.matches;
            updateControl();
        });

        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting && entry.intersectionRatio >= 0.3;
            schedule();
        }, {threshold:0.3});
        observer.observe(section);
        updateControl();
    }

    const principles = document.querySelector('.fhp-principles');
    startRotation(principles, principles.querySelector('.fhp-indicators'), () => {
        principles.dispatchEvent(new Event('firsov:advance-principle'));
    }, principles.querySelector('.fhp-principle-copy'));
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

    startRotation(feature, feature.querySelector('.fc-arrows'), () => move(1), counter);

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
    const gallery = document.querySelector('.fc-service-gallery');
    const galleryPosition = document.querySelector('.fc-gallery-position');
    if (gallery && galleryPosition) {
        const photos = Array.from(gallery.children);
        galleryPosition.max = String(photos.length - 1);

        function photoOffsets() {
            const limit = gallery.scrollWidth - gallery.clientWidth;
            return photos.map(photo => Math.min(photo.offsetLeft - photos[0].offsetLeft, limit));
        }

        function showPhoto(index) {
            const safeIndex = Math.max(0, Math.min(photos.length - 1, index));
            galleryPosition.value = String(safeIndex);
            gallery.scrollTo({left: photoOffsets()[safeIndex], behavior: reducedMotion.matches ? 'instant' : 'smooth'});
        }

        galleryPosition.addEventListener('input', () => showPhoto(Number(galleryPosition.value)));
        gallery.addEventListener('scroll', () => {
            const nearest = photoOffsets().reduce((previous, offset, index, offsets) =>
                Math.abs(offset - gallery.scrollLeft) < Math.abs(offsets[previous] - gallery.scrollLeft) ? index : previous, 0);
            galleryPosition.value = String(nearest);
            galleryPosition.setAttribute('aria-valuetext', 'Фото ' + (nearest + 1) + ' из ' + photos.length);
        }, {passive:true});
        gallery.addEventListener('keydown', event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            showPhoto(Number(galleryPosition.value) + (event.key === 'ArrowRight' ? 1 : -1));
        });
        galleryPosition.setAttribute('aria-valuetext', 'Фото 1 из ' + photos.length);
        const carousel = gallery.closest('.fc-service-carousel');
        startRotation(carousel, carousel, () => {
            showPhoto((Number(galleryPosition.value) + 1) % photos.length);
        });
    }

    const cards = document.querySelector('.fc-cards');
    const indicator = document.querySelector('.fc-progress i');
    cards.addEventListener('scroll', () => {
        const extent = cards.scrollWidth - cards.clientWidth;
        indicator.style.transform = 'translateX(' + (extent ? 200 * cards.scrollLeft / extent : 0) + '%)';
    }, {passive:true});
})();