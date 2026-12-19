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
        if (dialog === contact) contact.querySelector('#fhp-contact-title')?.setAttribute('autofocus', '');
        dialog.showModal();
        updateMenuButtons(dialog === menu);
        if (dialog === contact) {
            contact.dispatchEvent(new CustomEvent('brief:open', {
                detail: Boolean(button.closest('#inquiry'))
            }));
        }
    }

    async function closeDialog(dialog) {
        if (!dialog.open || dialog.hasAttribute('data-leaving')) return;
        if (dialog === contact) {
            const opacity = getComputedStyle(dialog).opacity;
            dialog.setAttribute('data-leaving', '');
            dialog.dispatchEvent(new Event('brief:close'));
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches && dialog.animate) {
                const effect = dialog.animate([{
                    opacity
                }, {
                    opacity: '0'
                }], {
                    duration: 190,
                    easing: 'ease-out',
                    fill: 'both'
                });
                await effect.finished.catch(() => {});
                effect.cancel();
            }
            if (!dialog.open || !dialog.hasAttribute('data-leaving')) return;
            dialog.removeAttribute('data-leaving');
        }
        dialog.close();
        updateMenuButtons(false);
        returnFocus?.focus({
            preventScroll: true
        });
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
        }, {
            rootMargin: '-30px 0px 0px',
            threshold: 0
        });
        observer.observe(controls);
    }

    if (menu && contact) setupDialogs();
    if (menu) setupSubmenus();
    setupStickyHeader();

})();


(() => {
    const dialog = document.querySelector('#fhp-contact');
    const form = dialog.querySelector('form');
    const status = dialog.querySelector('.fhp-form-status');
    const name = form.querySelector('input[type=text]');
    const phone = form.querySelector('input[type=tel]');
    const action = form.querySelector('input[type=submit]');
    dialog.querySelector('.fc-brief-intro').textContent = 'Можно проверить заполнение полей. Данные не отправляются.';
    dialog.addEventListener('brief:open', () => {
        dialog.scrollTop = 0;
        dialog.querySelector('h2').focus({
            preventScroll: true
        });
    });
    form.noValidate = true;
    const rules = [
        [name, 'Имя', 'Как вас зовут?', 'Укажите имя', value => /\p{L}/u.test(value)],
        [phone, 'Телефон', '+7 или код вашей страны', 'Проверьте номер и код страны', value =>
            /^\+?[\d\s().-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ''))
        ]
    ];
    const validate = rules.map(([field, label, placeholder, message, test], i) => {
        field.id ||= 'fc-contact-' + i;
        field.required = true;
        field.placeholder = placeholder;
        field.autocomplete = i === 0 ? 'name' : 'tel';
        const head = document.createElement('label');
        head.htmlFor = field.id;
        head.textContent = label;
        const error = document.createElement('span');
        error.className = 'fc-error';
        error.id = field.id + '-error';
        field.setAttribute('aria-describedby', error.id);
        field.before(head);
        field.after(error);
        const reset = () => {
            field.removeAttribute('aria-invalid');
            field.setCustomValidity('');
            status.textContent = '';
            error.textContent = '';
        };
        field.addEventListener('input', reset);
        dialog.addEventListener('brief:open', reset);
        return () => {
            const valid = test(field.value.trim());
            field.setCustomValidity(valid ? '' : message);
            field.setAttribute('aria-invalid', String(!valid));
            error.textContent = valid ? '' : message;
            return valid;
        };
    });
    {
        action.type = 'button';
        action.value = 'Проверить данные';
        action.disabled = false;
        const policy = form.querySelector('.popup__policy');
        if (policy) policy.textContent = 'Политика конфиденциальности';
    }

    function check(event) {
        const valid = validate.map(test => test()).every(Boolean);

        event.preventDefault();
        event.stopImmediatePropagation();
        if (!valid) {
            status.textContent = '';
            form.querySelector('input[aria-invalid=true]')?.focus();
        } else {
            status.textContent = 'Имя и телефон указаны верно. Заявка не отправлена.';
        }
    }
    form.addEventListener('submit', check, true);
    {
        action.addEventListener('click', check, true);
        form.addEventListener('keydown', event => {
            if (event.key === 'Enter' && event.target.matches('input')) check(event);
        });
    }
})();

const detail = document.querySelector('#detail');
document.querySelectorAll('[data-zoom]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    const image = link.querySelector('img') || link.closest('figure').querySelector('img');
    detail.querySelector('img').src = image.src;
    detail.querySelector('img').alt = image.alt;
    detail.showModal();
}));
detail.addEventListener('click', () => detail.close());

;
(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)'),
        root = document.querySelector('.sa-content');

    function show(el, photo = false, delay = 0) {
        if (!el || reduce.matches || !el.animate) return;
        el.getAnimations().forEach(a => a.cancel());
        const easing = 'cubic-bezier(.17,.72,.24,1)';
        el.animate([{
            opacity: 0,
            transform: 'translateY(22px)'
        }, {
            opacity: 1,
            transform: 'none'
        }], {
            duration: 760,
            easing,
            delay,
            fill: 'backwards'
        });
        const im = photo && el.querySelector('img');
        if (im) im.animate([{
            transform: 'scale(1.055)'
        }, {
            transform: 'scale(1)'
        }], {
            duration: 1350,
            delay,
            easing
        });
    }
    const tabs = [...root.querySelectorAll('[role=tab]')],
        panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
    panels.forEach((p, i) => {
        p.hidden = i !== 0;
        p.setAttribute("aria-hidden", String(i !== 0))
    });

    function select(i, focus) {
        i = (i + 7) % 7;
        if (!panels[i].hidden) return;
        tabs.forEach((t, j) => {
            t.tabIndex = i === j ? 0 : -1;
            t.setAttribute('aria-selected', String(i === j));
            panels[j].hidden = i !== j;
            panels[j].setAttribute("aria-hidden", String(i !== j))
        });
        const t = tabs[i],
            bar = t.parentElement;
        if (focus) t.focus({
            preventScroll: true
        });
        bar.scrollTo({
            left: t.offsetLeft - tabs[0].offsetLeft - Math.floor((bar.clientWidth / t.clientWidth - 1) * .5) * (tabs[1].offsetLeft - tabs[0].offsetLeft),
            behavior: reduce.matches ? 'instant' : 'smooth'
        });
        show(panels[i].firstElementChild, true);
        show(panels[i].lastElementChild, false, 55);
    }
    tabs.forEach((t, i) => {
        t.onclick = () => select(i, false);
        t.onkeydown = e => {
            let v = ({
                ArrowRight: i + 1,
                ArrowLeft: i - 1,
                Home: 0,
                End: 6
            })[e.key];
            if (v !== undefined) {
                e.preventDefault();
                select(v, true)
            }
        };
        let point;
        panels[i].addEventListener('touchstart', e => point = e.touches[0], {
            passive: true
        });
        panels[i].addEventListener('touchend', e => {
            if (!point) return;
            let dx = e.changedTouches[0].clientX - point.clientX,
                dy = e.changedTouches[0].clientY - point.clientY;
            if (Math.abs(dx) > Math.max(52, 1.6 * Math.abs(dy))) select(i - Math.sign(dx), false);
            point = null
        }, {
            passive: true
        })
    });
    root.querySelectorAll('details:not(#questions details)').forEach(el => el.addEventListener('toggle', () => {
        if (el.open) show(el.querySelector('p'))
    }));
    root.querySelectorAll('#path .turn button').forEach((el, i) => el.onclick = () => select(tabs.findIndex(v => v.tabIndex === 0) + (i ? 1 : -1), false));
    function swipe(el, move) {
        let start;
        el.addEventListener('touchstart', e => start = e.touches.length === 1 ? e.touches[0] : null, {
            passive: true
        });
        el.addEventListener('touchend', e => {
            if (!start) return;
            const dx = e.changedTouches[0].clientX - start.clientX,
                dy = e.changedTouches[0].clientY - start.clientY;
            if (Math.abs(dx) > Math.max(52, 1.6 * Math.abs(dy))) move(-Math.sign(dx));
            start = null;
        }, {
            passive: true
        });
    }

    function keys(surface, cb) {
        surface.addEventListener('keydown', e => {
            if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
            e.preventDefault();
            cb(e.key === 'ArrowRight' ? 1 : -1, true);
        });
    }
    const deck = root.querySelector('.ed-works'),
        slides = [...deck.querySelectorAll('a')],
        pick = [...deck.querySelectorAll('.project-nav>button')],
        counter = deck.querySelector('.project-nav>span');
    let current = 0;
    slides.forEach((slide, i) => slide.inert = i !== current);

    function choose(i, focus) {
        current = (i + slides.length) % slides.length;
        slides.forEach((v, j) => {
            const active = current === j;
            v.classList.toggle('current', active);
            v.inert = !active;
            pick[j].setAttribute('aria-pressed', String(active));
        });
        if (focus) pick[current].focus({
            preventScroll: true
        });
        counter.textContent = '0' + (current + 1) + ' из 0' + slides.length;
        counter.setAttribute('aria-label', counter.textContent + ' — ' + slides[current].querySelector('h3').textContent);
        show(slides[current].querySelector('h3'));
    }
    const step = (delta, focus) => choose(current + delta, focus);
    pick.forEach((el, i) => el.onclick = () => choose(i));
    deck.querySelectorAll('.turn button').forEach((el, i) => el.onclick = () => step(i ? 1 : -1));
    swipe(deck, step);
    keys(deck, step);
    if (reduce.matches || !window.IntersectionObserver) return;
    const io = new IntersectionObserver(entries => entries.forEach(({
        target: t,
        isIntersecting,
        boundingClientRect: r
    }) => {
        if (!isIntersecting) return;
        io.unobserve(t);
        if (r.top < 0 || reduce.matches || !t.animate) return;
        const ease = 'cubic-bezier(.17,.72,.24,1)';
        if (t.matches('.island-scale')) {
            t.querySelector('[data-dimension]').animate([
                {strokeDasharray: '312', strokeDashoffset: '312'},
                {strokeDasharray: '312', strokeDashoffset: '0'}
            ], {duration: 670, easing: ease});
        } else if (t.matches('h2')) {
            t.animate([{
                opacity: 0,
                clipPath: 'inset(0 0 96% 0)',
                transform: 'translateY(25px)'
            }, {
                opacity: 1,
                clipPath: 'inset(0 0 -12% 0)',
                transform: 'none'
            }], {
                duration: 760,
                easing: ease
            });
        } else if (t.matches('.sa-pair figure,.ed-works,.studio-portrait,.plate figure')) {
            t.animate([{
                clipPath: 'inset(0 5% 7% 0)',
                opacity: .35
            }, {
                clipPath: 'inset(0 -50% -35% 0)',
                opacity: 1
            }], {
                duration: 1120,
                easing: ease
            });
        } else {
            const group = t.parentElement.matches('.sa-cards,.ed-press');
            show(t, false, group && innerWidth > 760 ? [...t.parentElement.children].indexOf(t) % 4 * 85 : 0);
        }
    }), {
        rootMargin: '0px 0px -3% 0px'
    });
    root.querySelectorAll('h2,.island-scale,.sa-cards article,.sa-pair figure,.sa-pair .samples,.ed-works,.studio-portrait,.plate figure,.studio-facts,.ed-press a,.sa-faq>div+div,#path [role=tablist],.sa-end p').forEach(e => io.observe(e));
    show(document.querySelector('.sauna-bottom'), false, 80);
})();
;
// Prices are calculated in the browser. The example remains readable without JS.
(() => {
    const field = document.getElementById('flat-area');
    if (!field) return;
    const hint = document.getElementById('area-hint');
    const outputs = [...document.querySelectorAll('#tarify output')];
    const slider = document.querySelector('#tarify .area-slider');
    const format = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2});
    const example = document.getElementById('full-example');
    const basis = outputs.map(el => {
        const label = document.createElement('span');
        label.className = 'amount-basis';
        el.before(label);
        return label;
    });
    const render = () => {
        const raw = field.value.trim().replace(',', '.');
        const area = Number(raw);
        let error = '';
        if (!raw) error = 'Укажите площадь квартиры.';
        else if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) error = 'Введите число, например 80,5.';
        else if (area <= 0) error = 'Площадь должна быть больше нуля.';
        else if (area > 999999) error = 'Проверьте площадь в м².';
        field.setAttribute('aria-invalid', String(Boolean(error)));
        if (!error && slider) {
            slider.max = Math.max(300,Math.ceil(area));
            slider.value = area;
            slider.setAttribute('aria-valuetext',format.format(area)+' м²');
        }
        hint.textContent = error || 'Можно указать доли метра, например 80,5.';
        const surface = format.format(area) + ' м²';
        outputs.forEach((el,index) => {
            basis[index].textContent = error ? '' : 'За ' + surface;
            const price = Math.round(area * 100) * Number(el.dataset.rate) / 100;
            el.textContent = error ? '—' : 'от\u00a0' + format.format(price) + '\u00a0₽';
        });
        if (example) {
            const fullRate = Number(outputs[1].dataset.rate);
            const total = Math.round(area * 100) * fullRate / 100;
            example.textContent = error ? 'укажите площадь квартиры для расчёта' :
                surface + ' × ' + format.format(fullRate) + ' ₽/м² = ' + format.format(total) + ' ₽';
        }
    };
    field.addEventListener('input', render);
    slider?.addEventListener('input', () => {
        field.value = slider.value.replace('.', ',');
        render();
    });
    field.closest('.area').hidden = false;
    render();
})();

(() => {
    const pair = document.querySelector('#island');
    if (!pair) return;
    const modes = [...pair.querySelectorAll('.modes button')];
    const pictures = [...pair.querySelectorAll('.island-view figure')];
    const caption = pair.querySelector('.frame-caption');
    const select = i => {
        if (caption) {
            caption.textContent = i === 1 ? 'Остров · 1 800 × 800 мм · Свес 400 мм' : 'Victory Park Residences · Кухонный остров';
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
                for (const element of [pictures[i], caption]) {
                    element.getAnimations().forEach(effect => effect.cancel());
                    element.animate([{opacity:.55}, {opacity:1}], {duration:380,easing:'ease-out'});
                }
            }
        }
        modes.forEach((mode,n) => {
            mode.setAttribute('aria-pressed',String(n === i));
            pictures[n].hidden = i !== n;
        });
    };
    modes.forEach((mode,i) => {
        mode.addEventListener('click', () => select(i));
        mode.addEventListener('keydown', event => {
            if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
            event.preventDefault();
            const j = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1-i;
            select(j);
            modes[j].focus({preventScroll:true});
        });
    });
    select(1);
    pair.querySelector('.modes').hidden = false;
})();

(() => {
    const guide = document.querySelector('.section-guide');
    if (!guide) return;
    guide.addEventListener('keydown', event => {
        if (event.key === 'Escape' && guide.open) {
            guide.open = false;
            guide.querySelector('summary').focus({preventScroll: true});
        }
    });
    guide.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
        guide.open = false;
    }));
})();

;
(() => {
    const root = document.querySelector('.sa-content');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const hover = matchMedia('(hover: hover) and (pointer: fine)');
    const narrow = matchMedia('(max-width: 760px)');
    const all = (parent, selector) => [...parent.querySelectorAll(selector)];

    function preview(node, run) {
        let timer;
        const stop = () => clearTimeout(timer);
        node.addEventListener('pointerenter', event => {
            if (hover.matches && event.pointerType === 'mouse') timer = setTimeout(run, 135);
        });
        node.addEventListener('pointerleave', stop);
        node.addEventListener('pointerdown', stop);
    }

    function swipe(node, change, guardClick = false) {
        let start;
        let ignoreTap = false;
        node.addEventListener('touchstart', event => {
            ignoreTap = false;
            start = event.touches.length === 1 ? event.touches[0] : null;
        }, {passive: true});
        // Claim the horizontal gesture before the browser starts momentum
        // scrolling and consumes the next tap. Leave vertical scroll and pinch alone.
        if (guardClick) node.addEventListener('touchmove', event => {
            if (!start || event.touches.length !== 1 || !event.cancelable) return;
            const x = event.touches[0].clientX - start.clientX;
            const y = event.touches[0].clientY - start.clientY;
            if (Math.abs(x) > Math.max(8, Math.abs(y) * 1.65)) event.preventDefault();
        }, {passive: false});
        node.addEventListener('touchend', event => {
            if (!start) return;
            const x = event.changedTouches[0].clientX - start.clientX;
            const y = event.changedTouches[0].clientY - start.clientY;
            if (Math.abs(x) > Math.max(42, Math.abs(y) * 1.65)) {
                ignoreTap = guardClick;
                if (guardClick && event.cancelable) event.preventDefault();
                change(-Math.sign(x));
            }
            start = null;
        }, {passive: !guardClick});
        if (guardClick) node.addEventListener('click', event => {
            if (!ignoreTap || !event.detail || event.pointerType === 'mouse') return;
            event.preventDefault();
            event.stopImmediatePropagation();
            ignoreTap = false;
        }, true);
        node.addEventListener('touchcancel', () => start = null);
    }

    function choice(block, selector, render, surface, onHover = false, replay = false) {
        const buttons = all(block, selector);
        let index = -1;
        const select = next => {
            next = (next + buttons.length) % buttons.length;
            if (index === next && !replay) return;
            const previous = index;
            index = next;
            buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
            render(index, buttons[index], previous);
        };
        buttons.forEach((button, i) => {
            button.addEventListener('click', () => select(i));
            if (onHover) preview(button, () => select(i));
            button.addEventListener('keydown', event => {
                const keys = {ArrowLeft: i-1, ArrowRight: i+1, ArrowUp: i-1, ArrowDown: i+1,
                              Home: 0, End: buttons.length-1};
                if (!(event.key in keys)) return;
                event.preventDefault();
                select(keys[event.key]);
                buttons[index].focus({preventScroll: true});
            });
        });
        block.classList.add('interactive');
        select(Math.max(0, buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true')));
        const move = delta => select(index + delta);
        if (surface) swipe(surface, move, replay);
        return {move, select};
    }

    const tour = root.querySelector('.tour');
    const story = root.querySelector('.opening:has(.scene-nav)');
    if (story) {
        const scenes = all(story, '.opening-scenes article');
        const finish = story.classList.contains('finish-opening');
        choice(story, '.scene-nav button', index => {
            story.style.setProperty('--scene', index);
            scenes.forEach((card, i) => {
                card.classList.toggle('current', i === index);
                if (finish) card.inert = i !== index;
            });
        }, story.querySelector('.opening-scenes'));
    }
    if (tour) {
        const frames = all(tour, '.tour-view figure');
        const captions = all(tour, '.tour-index > div');
        choice(tour, '.tour-index button', index => {
            frames.forEach((frame, i) => {
                frame.classList.toggle('current', i === index);
                frame.inert = i !== index;
                captions[i].classList.toggle('current', i === index);
            });
        }, tour.querySelector('.tour-view'));
    }

    const rooms = all(root, '.room-strip li');
    if (rooms.length && 'IntersectionObserver' in window) {
        const track = rooms[0].parentNode;
        const shown = new IntersectionObserver(entries => {
            for (const {target, intersectionRatio} of entries) {
                target.classList.toggle('in-view', intersectionRatio >= .48);
            }
        }, {root: track, threshold: [.48]});
        track.classList.add('tracked');
        rooms.forEach(tile => shown.observe(tile));
    }
    rooms.forEach(tile => {
        const activate = () => {
            if (!narrow.matches) rooms.forEach(other => other.classList.toggle('current', other === tile));
        };
        preview(tile, activate);
        tile.addEventListener('focusin', () => {
            activate();
            if (narrow.matches && tile.querySelector(':focus-visible')) {
                tile.scrollIntoView({block: 'nearest', inline: 'start', behavior:'instant'});
            }
        });
    });

    function crossfade(lines, active) {
        lines.forEach((text, i) => {
            text.classList.toggle('current', i === active);
            text.setAttribute('aria-hidden', String(i !== active));
        });
    }

    // Keep the underlying styles at the destination. A new click samples the
    // current frame before retiring the old effect, including a pending caption.
    const effects = new WeakMap();
    function play(node, frames, duration, easing = 'cubic-bezier(.22,.68,.28,1)') {
        effects.get(node)?.cancel();
        if (reduced.matches || !node.animate) return;
        effects.set(node, node.animate(frames, {duration, easing}));
    }

    function describe(lines, active, previous) {
        if (previous < 0 || reduced.matches) {
            lines.forEach(line => effects.get(line)?.cancel());
            crossfade(lines, active);
            return;
        }
        const starting = lines.map(line => {
            const css = getComputedStyle(line);
            return {opacity: Number(css.opacity), transform: css.transform, color: css.color};
        });
        crossfade(lines, active);
        lines.forEach((line, i) => {
            const start = starting[i];
            const leave = {opacity: 0, transform: 'translateY(-8px)'};
            effects.get(line)?.cancel();
            if (i !== active) {
                if (start.opacity) play(line, [
                    {...start, visibility: 'visible'}, {...leave, visibility: 'visible'}
                ], 255);
                return;
            }
            // 540 ms to enter, 740 ms to settle. Replay the same paragraph too.
            play(line, [
                {...start, offset: 0, easing: 'ease-out'},
                {...leave, offset: .2},
                {opacity: 0, transform: 'translateY(23px)', color: '#89542a', offset: .422,
                 easing: 'cubic-bezier(.2,.65,.24,.98)'},
                {opacity: 1, transform: 'translateY(2px)', color: '#744822', offset: .78, easing: 'ease-out'},
                {opacity: 1, transform: 'none', color: getComputedStyle(line).color, offset: 1}
            ], 1280, 'linear');
        });
    }

    function illuminate(light, x, y) {
        light.style.setProperty('--light-x', x);
        light.style.setProperty('--light-y', y);
        play(light, [{opacity: 0}, {opacity: .94, offset: .36}, {opacity: .32, offset: .74}, {opacity: 0}], 1570, 'ease-in-out');
    }

    function approach(node, destination, turn, retreat) {
        const start = getComputedStyle(node).transform;
        // The default selection is still a wide shot on the first click.
        const pullBack = retreat && start !== 'none';
        node.style.transform = reduced.matches ? 'none' : destination;
        if (reduced.matches) {
            effects.get(node)?.cancel();
            return;
        }
        const frames = [{transform: start, easing: 'cubic-bezier(.28,.08,.25,1)'}];
        if (pullBack) frames.push({transform:retreat, offset:.31, easing:'ease-in-out'});
        frames.push(
            {transform:turn, offset: pullBack ? .62 : .42, easing:'cubic-bezier(.22,.58,.22,1)'},
            {transform:destination}
        );
        play(node, frames, 1420, 'linear');
    }

    const steam = root.querySelector('.steam');
    if (steam) {
        const panels = all(steam, '.triptych article');
        const copy = all(steam, '.steam-copy p');
        // Sunlit birches, curved bench and stone basin.
        const targets = [[38, 44, -1.9], [61, 48, 1.8], [67, 64, 1.5]];
        function syncPanels() {
            const current = steam.querySelector('.triptych article.current');
            const focused = document.activeElement;
            current.inert = false;
            if (narrow.matches && panels.some(panel => panel !== current && panel.contains(focused))) {
                current.querySelector('h3 button').focus({preventScroll:true});
            }
            panels.forEach(panel => {
                panel.inert = narrow.matches && panel !== current;
                panel.querySelector('.bath-zoom').inert = panel !== current;
            });
        }
        narrow.addEventListener('change', syncPanels);
        const {move} = choice(steam, '.triptych h3 button', (index, button, previous) => {
            steam.style.setProperty('--active', index);
            panels.forEach((panel, i) => {
                panel.classList.toggle('current', i === index);
                if (i !== index) {
                    const image = panel.querySelector('img');
                    if (image.style.transform && image.style.transform !== 'none') {
                        const start = getComputedStyle(image).transform;
                        image.style.transform = 'none';
                        play(image, [{transform:start},{transform:'none'}], 820);
                    }
                    effects.get(panel.querySelector('.bath-light'))?.cancel();
                    effects.get(panel.querySelector('button span'))?.cancel();
                }
            });
            syncPanels();
            describe(copy, index, previous);
            if (previous < 0) return;
            const panel = panels[index];
            const [x, y, angle] = targets[index];
            const pan = 'translate3d(' + (50-x)*.21 + '%, ' + (50-y)*.23 + '%, 0)';
            approach(panel.querySelector('img'), pan+' scale(1.146)',
                'perspective(1900px) '+pan+' rotateY('+angle+'deg) rotateX(-1.2deg) scale(1.108)',
                index === previous ? 'scale(1.018)' : null);
            illuminate(panel.querySelector('.bath-light'), x+'%', y+'%');
            play(button.querySelector('span'), [
                {transform:'translate3d(0,0,0)'},
                {transform:'translate3d(9px,-9px,0)', color:'#ffdaa6', offset:.38},
                {transform:'none', color:'#fffcf5'}
            ], 1150, 'ease-in-out');
        }, steam.querySelector('.triptych'), false, true);
        all(steam, '.turn button').forEach((arrow, i) => {
            arrow.addEventListener('click', () => move(i ? 1 : -1));
        });
        reduced.addEventListener('change', () => {
            for (const node of all(steam,'img,.bath-light,button span,.steam-copy p')) {
                effects.get(node)?.cancel();
                if (node.matches('img')) node.style.transform = 'none';
            }
        });
    }

    const pool = root.querySelector('#pool');
    if (pool) {
        const frame = pool.querySelector('figure');
        const plane = frame.querySelector('.pool-plane');
        const image = plane.querySelector('img');
        const light = plane.querySelector('.bath-light');
        const pins = all(plane,'.pool-pins button');
        const copy = all(pool,'.pool-story p');
        const zoom = 1.075, crop = .07, travel = .033;
        const title = frame.querySelector('h2');
        const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
        frame.style.setProperty('--pool-scale', zoom);

        // One plane carries the photograph, light and markers. Its parent
        // supplies the small scroll shift without overwriting the click motion.
        const poses = [
            {x:-.008, y:-.037, yaw:.4, pitch:1.65, scale:1.162},
            {x:-.046, y:.034, yaw:-1.65, pitch:-1.1, scale:1.145},
            {x:.054, y:-.028, yaw:1.85, pitch:1, scale:1.152}
        ];
        const {select} = choice(pool, '.pool-index button', (index, button, previous) => {
            pool.style.setProperty('--detail', index);
            pins.forEach((pin, i) => {
                pin.setAttribute('aria-pressed', String(i === index));
                effects.get(pin.firstElementChild)?.cancel();
            });
            describe(copy, index, previous);
            if (previous < 0) return;
            frame.classList.add('focused');
            const pin = pins[index];
            const pose = poses[index];
            const pan = 'translate3d('+pose.x*100+'%, '+pose.y*100+'%, 0)';
            const turn = 'perspective(2600px) '+pan+' rotateY('+pose.yaw+'deg) rotateX('+pose.pitch+'deg) scale(1.126)';
            // Between details, widen the view before approaching the new target.
            const retreat = index === previous ? 'scale(1.018)' :
                'translate3d('+pose.x*25+'%, '+pose.y*25+'%, 0) scale(1.068)';
            approach(plane, pan+' scale('+pose.scale+')', turn, retreat);
            illuminate(light, pin.style.left, pin.style.top);
            play(pin.firstElementChild, [
                {opacity:0, transform:'scale(.78)'},
                {opacity:1, transform:'scale(1.22)', offset:.24},
                {opacity:0, transform:'scale(2.35)'}
            ], 1140, 'ease-out');
        }, frame, false, true);
        pins.forEach((pin,i) => pin.addEventListener('click', () => select(i)));
        frame.addEventListener('click', event => {
            if (event.target.closest('a,button')) return;
            const box = frame.getBoundingClientRect();
            // Choose the nearest visible feature in photograph coordinates.
            const distances = pins.map(pin => {
                const spot = pin.getBoundingClientRect();
                return Math.hypot((event.clientX-spot.left-spot.width/2)/box.width,
                                  (event.clientY-spot.top-spot.height/2)/box.height*.68);
            });
            select(distances.indexOf(Math.min(...distances)));
        });

        function locate() {
            if (!image.naturalWidth) return;
            const width = frame.clientWidth, height = frame.clientHeight;
            const wide = width/height > 2.85;
            const focus = wide ? .74 : .84;
            frame.style.setProperty('--waterline', focus*100+'%');
            const rest = width/height < 1.24 ? [.326,.591] : [.144,wide ? .786 : .814];
            const positions = [[.55,.738],[.693,.51],rest];
            const scale = Math.max(width/image.naturalWidth, height/image.naturalHeight);
            const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
            const heading = title.getBoundingClientRect();
            const box = frame.getBoundingClientRect();
            // Intersect the safe rectangles for every destination once. Do not
            // clamp a point independently while the picture is in motion.
            const limits = [{x:0,y:0,scale:1}, ...poses];
            positions.forEach(([x,y], i) => {
                const pin = pins[i];
                let left = (width-w)*.5 + w*x;
                let top = (height-h)*focus + h*y;
                for (const pose of limits) {
                    const factor = zoom*pose.scale;
                    const pad = Math.ceil(pin.offsetWidth*factor/2)+17;
                    const horizontal = pad + width*(pose.scale === 1 ? crop : .009);
                    const vertical = pad + height*(travel+.013);
                    const sx = width*(.5+pose.x*zoom), sy = height*(.5+pose.y*zoom);
                    const localX = n => width/2+(n-sx)/factor;
                    const localY = n => height/2+(n-sy)/factor;
                    left = clamp(left, localX(horizontal), localX(width-horizontal));
                    const center = box.left+sx+(left-width/2)*factor;
                    const underTitle = center < heading.right+pad && center > heading.left-pad;
                    const clearance = underTitle ? heading.bottom-box.top : 0;
                    top = clamp(top,localY(clearance+vertical),localY(height-vertical));
                }
                pin.style.left = left + 'px';
                pin.style.top = top + 'px';
                if (pin.getAttribute('aria-pressed') === 'true') {
                    light.style.setProperty('--light-x', pin.style.left);
                    light.style.setProperty('--light-y', pin.style.top);
                }
            });
        }
        image.addEventListener('load',locate);
        if ('ResizeObserver' in window) {
            const sizing = new ResizeObserver(locate);
            sizing.observe(frame);
            sizing.observe(title);
        } else window.addEventListener('resize',locate);
        locate();
        reduced.addEventListener('change', () => {
            plane.style.transform = 'none';
            for (const node of [plane,light,...copy,...all(plane,'.pin-wave')]) effects.get(node)?.cancel();
        });

        let pending = false;
        function depth() {
            const box = frame.getBoundingClientRect();
            const progress = Math.max(0, Math.min(1, (innerHeight-box.top)/(innerHeight+box.height)));
            const mask = Math.max(0, 1-progress*2.8);
            frame.style.setProperty('--shift', reduced.matches ? '0px' : (progress*2-1)*box.height*travel+'px');
            frame.style.setProperty('--inset', reduced.matches ? '0%' : mask*crop*100+'%');
            pending = false;
        }
        function schedule() {
            if (!pending) requestAnimationFrame(depth);
            pending = true;
        }
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(([entry]) => {
                if (entry.isIntersecting) {
                    schedule();
                    window.addEventListener('scroll', schedule, {passive:true});
                } else window.removeEventListener('scroll',schedule);
            }).observe(frame);
            reduced.addEventListener('change',schedule);
        }
    }

    const materials = root.querySelector('#materials');
    if (materials) {
        const notes = all(materials, '.notes p');
        choice(materials, '.samples button', i => {
            materials.dataset.look = i;
            crossfade(notes, i);
        }, materials.querySelector('figure'), true);
    }

    const team = root.querySelector('#people');
    if (team) {
        const track = team.querySelector('.ed-people');
        const buttons = all(team, '.turn button');
        if ('IntersectionObserver' in window) {
            const inFrame = new IntersectionObserver(entries => {
                for (const {target, intersectionRatio} of entries) {
                    target.classList.toggle('partial', intersectionRatio < .65);
                }
            }, {root:track, threshold:[.65]});
            for (const member of track.children) inFrame.observe(member);
        }
        let destination = 0;
        function move(step) {
            const limit = track.scrollWidth-track.clientWidth;
            const gap = track.children[1].offsetLeft-track.children[0].offsetLeft;
            if (step > 0 && destination >= limit - 1) destination = 0;
            else if (step < 0 && destination <= 1) destination = limit;
            else destination = Math.min(limit, Math.max(0, destination+step*gap));
            track.scrollTo({left: destination, behavior: reduced.matches ? 'instant' : 'smooth'});
        }
        const sync = () => destination = track.scrollLeft;
        track.addEventListener('scrollend', sync);
        track.addEventListener('touchend', sync, {passive:true});
        window.addEventListener('resize', sync);
        buttons.forEach((button, i) => button.addEventListener('click', () => move(i ? 1 : -1)));
        track.addEventListener('keydown', e => {
            if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
            e.preventDefault();
            if (e.key === 'Home') destination = track.scrollWidth-track.clientWidth;
            if (e.key === 'End') destination = 0;
            move(e.key === 'ArrowLeft'||e.key === 'End' ? -1 : 1);
        });
    }

    const prices = root.querySelector('.pricing:has(.rate-switch)');
    if (prices) {
        const stats = all(prices, '.rate-cover > div');
        const tables = all(prices, '.price-panel');
        choice(prices, '.rate-switch button', index => {
            prices.style.setProperty('--index', index);
            tables.forEach((page, i) => {
                page.hidden = stats[i].hidden = i !== index;
            });
        });
    }

    if (!reduced.matches && 'IntersectionObserver' in window) {
        const entry = new IntersectionObserver(records => records.forEach(({target, isIntersecting}) => {
            if (isIntersecting) {
                target.classList.add('entered');
                entry.unobserve(target);
            }
        }), {rootMargin:'0px 0px -3% 0px'});
        all(root, '.tour-view, .triptych, #residence, .doorway, .ed-people, .texture-set, .rate-cover, .room-strip ul, .opening-scenes').forEach(el => entry.observe(el));
    }
})();
