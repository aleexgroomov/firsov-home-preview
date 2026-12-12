/* Local three-block preview. All content and asset URLs come from the PHP template. */
(() => {
    'use strict';

    const root = document.querySelector('[data-firsov-home-preview]');
    if (!root) return;

    const menu = root.querySelector('#fhp-navigation');
    const contact = root.querySelector('#fhp-contact');
    const toggles = [...root.querySelectorAll('.fhp-menu-toggle')];
    let returnFocus = null;
    let menuOpener = null;

    function updateMenuButtons(isOpen) {
        toggles.forEach(button => button.setAttribute('aria-expanded', String(isOpen)));
    }

    function openDialog(dialog, button) {
        if (dialog === menu) menuOpener = button;
        returnFocus = button.closest('#fhp-navigation') ? menuOpener : button;
        if (menu.open) menu.close();
        if (contact.open) contact.close();
        dialog.showModal();
        updateMenuButtons(dialog === menu);
        if (dialog === contact) contact.querySelector('input[type=text]')?.focus();
    }

    function closeDialog(dialog) {
        dialog.close();
        updateMenuButtons(false);
        returnFocus?.focus({preventScroll: true});
    }

    function setupDialogs() {
        toggles.forEach(button => button.addEventListener('click', () => openDialog(menu, button)));
        root.querySelectorAll('.fhp-discuss').forEach(button => {
            button.addEventListener('click', () => openDialog(contact, button));
        });
        root.querySelector('.fhp-close-menu').addEventListener('click', () => closeDialog(menu));
        root.querySelector('.fhp-close-contact').addEventListener('click', () => closeDialog(contact));

        [menu, contact].forEach(dialog => {
            dialog.addEventListener('cancel', event => {
                event.preventDefault();
                closeDialog(dialog);
            });
            dialog.addEventListener('close', () => updateMenuButtons(false));
            dialog.addEventListener('click', event => {
                if (event.target !== dialog) return;
                const box = dialog.getBoundingClientRect();
                if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
                    closeDialog(dialog);
                }
            });
        });

        menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => closeDialog(menu)));
        if (document.body.classList.contains('firsov-studio-live')) return;
        contact.querySelector('form')?.addEventListener('submit', event => {
            event.preventDefault();
            event.stopImmediatePropagation();
            root.querySelector('.fhp-form-status').textContent = 'В локальном просмотре отправка отключена.';
        }, true);
    }

    function setupSubmenus() {
        menu.querySelectorAll('.menu-item-has-children').forEach((item, index) => {
            const submenu = item.querySelector(':scope > .sub-menu');
            const link = item.querySelector(':scope > a');
            if (!submenu || !link) return;
            submenu.id = `fhp-submenu-${index}`;
            submenu.hidden = true;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'fhp-submenu-toggle';
            button.setAttribute('aria-controls', submenu.id);
            button.setAttribute('aria-expanded', 'false');
            button.setAttribute('aria-label', `Подразделы: ${link.textContent.trim()}`);
            button.textContent = '+';
            link.after(button);
            button.addEventListener('click', () => {
                submenu.hidden = !submenu.hidden;
                button.setAttribute('aria-expanded', String(!submenu.hidden));
                button.textContent = submenu.hidden ? '+' : '−';
            });
        });
    }

    function setupStickyHeader() {
        const sticky = root.querySelector('#fhp-sticky');
        const controls = root.querySelector('.fhp-hero-controls');
        const observer = new IntersectionObserver(([entry]) => {
            const visible = !entry.isIntersecting;
            sticky.classList.toggle('fhp-visible', visible);
            sticky.inert = !visible;
            sticky.setAttribute('aria-hidden', String(!visible));
        }, {rootMargin: '-30px 0px 0px', threshold: 0});
        observer.observe(controls);
    }

    function setupPrinciples() {
        const section = root.querySelector('.fhp-principles');
        const slides = JSON.parse(root.querySelector('#fhp-principle-data').textContent);
        const title = root.querySelector('#fhp-principle-title');
        const copy = root.querySelector('#fhp-principle-text');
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
            root.querySelector('#fhp-slide-index').textContent = `${index + 1} из ${slides.length}`;
            section.dataset.index = String(index);
        }

        buttons.forEach((button, position) => button.addEventListener('click', () => showSlide(position)));
        section.addEventListener('firsov:advance-principle', () => showSlide(index + 1));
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

    setupDialogs();
    setupSubmenus();
    setupStickyHeader();
    setupPrinciples();
})();
