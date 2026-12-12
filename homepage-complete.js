(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function startRotation(section, controls, advance, liveRegion) {
        if (!controls) return;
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

    function setupPrinciples() {
        const section = document.querySelector('.fhp-principles');
        if (!section) return;
        const slides = JSON.parse(document.querySelector('#fhp-principle-data').textContent);
        const title = document.querySelector('#fhp-principle-title');
        const copy = document.querySelector('#fhp-principle-text');
        const images = [...section.querySelectorAll('.fhp-image-track img')];
        const buttons = [...section.querySelectorAll('[data-slide]')];
        let index = 0;
        let start = null;

        function showSlide(nextIndex) {
            index = (nextIndex + slides.length) % slides.length;
            const current = slides[index];
            const next = slides[(index + 1) % slides.length];
            title.textContent = current.title;
            copy.textContent = current.text;
            copy.classList.toggle('fhp-indent', index === 0);
            [current, next].forEach((slide, position) => {
                images[position].src = slide.image;
                images[position].alt = slide.alt;
            });
            buttons.forEach((button, position) => button.setAttribute('aria-pressed', String(position === index)));
            document.querySelector('#fhp-slide-index').textContent = `${index + 1} из ${slides.length}`;
            section.dataset.index = String(index);
        }

        buttons.forEach((button, position) => button.addEventListener('click', () => showSlide(position)));
        startRotation(section, section.querySelector('.fhp-indicators'),
            () => showSlide(index + 1), section.querySelector('.fhp-principle-copy'));
        section.addEventListener('keydown', event => {
            const changes = {ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: slides.length - 1};
            if (!(event.key in changes)) return;
            event.preventDefault();
            showSlide(changes[event.key]);
        });
        section.addEventListener('pointerdown', event => {
            if (event.isPrimary && event.pointerType !== 'mouse') {
                start = {x: event.clientX, y: event.clientY, id: event.pointerId};
            }
        });
        section.addEventListener('pointerup', event => {
            if (!start || start.id !== event.pointerId) return;
            const x = event.clientX - start.x;
            const y = event.clientY - start.y;
            if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.3) showSlide(index + (x < 0 ? 1 : -1));
            start = null;
        });
        section.addEventListener('pointercancel', () => { start = null; });
        showSlide(0);
    }

    function setupProjects() {
        const feature = document.querySelector('.fc-feature');
        if (!feature) return;
        const slides = Array.from(feature.querySelectorAll('.fc-slide'));
        const counter = feature.querySelector('.fc-count');
        let current = 0;
        function move(direction) {
            const focusedLink = slides[current].contains(document.activeElement);
            slides[current].hidden = true;
            current = (current + direction + slides.length) % slides.length;
            slides[current].hidden = false;
            if (focusedLink) slides[current].querySelector('a').focus({preventScroll: true});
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
    }

    setupPrinciples();
    setupProjects();

    // Demonstrate native validation without sending or storing visitor data.
    if (!document.body.classList.contains('firsov-studio-live')) {
        const form = document.querySelector('#fhp-contact form');
        const submit = form?.querySelector('input[type=submit]');
        if (submit) {
            const phone = form.querySelector('input[type=tel]');
            form.querySelectorAll('[aria-required=true]').forEach(field => { field.required = true; });
            form.addEventListener('input', () => {
                document.querySelector('.fhp-form-status').textContent = '';
            });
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
    if (cards && indicator) cards.addEventListener('scroll', () => {
        const extent = cards.scrollWidth - cards.clientWidth;
        indicator.style.transform = 'translateX(' + (extent ? 200 * cards.scrollLeft / extent : 0) + '%)';
    }, {passive:true});
})();