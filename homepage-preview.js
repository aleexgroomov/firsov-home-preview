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
        dialog.removeAttribute('data-leaving');
        if (dialog === contact) contact.querySelector('#fhp-contact-title')?.setAttribute('autofocus','');
        dialog.showModal();
        updateMenuButtons(dialog === menu);
        if (dialog === contact) {
            contact.dispatchEvent(new CustomEvent('brief:open', {detail: Boolean(button.closest('#inquiry'))}));
        }
    }

    async function closeDialog(dialog) {
        if (!dialog.open || dialog.hasAttribute('data-leaving')) return;
        if (dialog === contact) {
            const opacity = getComputedStyle(dialog).opacity;
            dialog.setAttribute('data-leaving','');
            dialog.dispatchEvent(new Event('brief:close'));
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches && dialog.animate) {
                const effect = dialog.animate([{opacity}, {opacity:'0'}], {duration:190,easing:'ease-out',fill:'both'});
                await effect.finished.catch(() => {});
                effect.cancel();
            }
            if (!dialog.open || !dialog.hasAttribute('data-leaving')) return;
            dialog.removeAttribute('data-leaving');
        }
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
        if (document.body.classList.contains('firsov-studio-live')) {
            const referer = contact.querySelector('input[name="referer"]');
            const campaign = contact.querySelector('input[name="utm_source"]');
            if (referer) referer.value = document.referrer || 'прямой заход';
            if (campaign) campaign.value = new URLSearchParams(location.search).get('utm_source') || 'не указан';
            return;
        }
    }

    function setupSubmenus() {
        menu.querySelectorAll('.menu-item-has-children').forEach((item, index) => {
            const submenu = item.querySelector(':scope > .sub-menu');
            const link = item.querySelector(':scope > a, :scope > .fhp-submenu-label');
            if (!submenu || !link) return;
            submenu.id = `fhp-submenu-${index}`;
            submenu.hidden = true;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'fhp-submenu-toggle';
            button.setAttribute('aria-controls', submenu.id);
            button.setAttribute('aria-expanded', 'false');
            button.setAttribute('aria-label', `Подразделы: ${link.textContent.trim()}`);
            const group = link.matches('.fhp-submenu-label, [href="#"]');
            if (group) {
                button.className = 'fhp-submenu-group';
                link.replaceWith(button);
            } else {
                link.after(button);
            }
            const label = group ? link.textContent.trim() + ' ' : '';
            button.textContent = label + '+';
            button.addEventListener('click', () => {
                submenu.hidden = !submenu.hidden;
                button.setAttribute('aria-expanded', String(!submenu.hidden));
                button.textContent = label + (submenu.hidden ? '+' : '−');
            });
        });
    }

    function setupStickyHeader() {
        const sticky = root.querySelector('#fhp-sticky');
        const controls = root.querySelector('.fhp-hero-controls');
        if (!sticky) return;
        if (!controls) {
            sticky.classList.add('fhp-visible');
            sticky.inert = false;
            sticky.setAttribute('aria-hidden', 'false');
            return;
        }
        const observer = new IntersectionObserver(([entry]) => {
            const visible = !entry.isIntersecting;
            sticky.classList.toggle('fhp-visible', visible);
            sticky.inert = !visible;
            sticky.setAttribute('aria-hidden', String(!visible));
        }, {rootMargin: '-30px 0px 0px', threshold: 0});
        observer.observe(controls);
    }

    if (menu && contact) setupDialogs();
    if (menu) setupSubmenus();
    setupStickyHeader();

})();
