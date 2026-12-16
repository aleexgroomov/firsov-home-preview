(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function startRotation(section, controls, advance, liveRegion) {
        if (!controls) return;
        let visible = false, pointerDown = false, first = true, timer;
        const schedule = () => {
            clearTimeout(timer);
            // A parked mouse must not block an entire section. Pause while reading
            // from the keyboard, dragging a slide or using a dialog.
            const paused = !visible || document.hidden || pointerDown ||
                section.matches(':focus-within') || document.querySelector('dialog[open]');
            if (liveRegion) liveRegion.setAttribute('aria-live', paused ? 'polite' : 'off');
            if (paused) return;
            timer = setTimeout(() => {
                first = false;
                advance();
                schedule();
            }, first ? 1550 : 5900);
        };
        section.addEventListener('pointerdown', () => {
            pointerDown = true;
            first = false;
            schedule();
        });
        const release = () => {
            if (!pointerDown) return;
            pointerDown = false;
            schedule();
        };
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
        section.addEventListener('focusin', schedule);
        section.addEventListener('focusout', () => queueMicrotask(schedule));
        document.addEventListener('visibilitychange', schedule);
        document.querySelectorAll('dialog').forEach(dialog => {
            new MutationObserver(schedule).observe(dialog, {attributes: true, attributeFilter: ['open']});
        });
        new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting && entry.intersectionRatio >= .16;
            schedule();
        }, {threshold: [0, .16]}).observe(section);
    }

    function reveal(node, photo = false) {
        if (!node || !node.animate || reducedMotion.matches) return;
        node.animate(photo
            ? [{opacity: .38, scale: '1.025'}, {opacity: 1, scale: '1'}]
            : [{opacity: .15, transform: 'translateY(10px)'}, {opacity: 1, transform: 'translateY(0)'}],
            {duration: photo ? 850 : 540, easing: 'cubic-bezier(.22,.7,.2,1)'});
    }

    // Bind short Russian words to the following word, including carousel updates.
    const bindWords = value => value.replace(/(^|[\s«(])((?:в|во|к|ко|а|но|о|об|и|у|с|со|из|за|на|не|ни|по|от|до|для|без|под|над|при|или|мы|вы|как|то|что|это|же|ли|я)) +(?=\S)/giu,'$1$2\u00a0');
    const typeset = value => bindWords(bindWords(value))
        .replace(/(\d\+?) +(?=(?:м²|минут|вопрос|лет|₽|000))/g,'$1\u00a0');
    // Show the original editorial placeholders only when comparing the artboard.
    if (new URLSearchParams(location.search).get('figma') === '1') {
        const headings = [
            ['Что мы проверяем','на объекте до передачи','ключей владельцу'],
            ['Какие вопросы мы','задаём владельцу','до первого эскиза'],
            ['Дом на Рублёвке 2400 м²:','как устроена работа','над крупным объектом']
        ];
        document.querySelectorAll('.fc-media-card').forEach((card,index) => {
            const title = card.querySelector('h3');
            const source = card.querySelector('.fc-media-location');
            card.classList.add('is-sample');
            const realTitle = title.textContent;
            const target = card.href;
            card.href = '#media-title';
            card.setAttribute('aria-haspopup','dialog');
            card.querySelector('.fc-reading').textContent = '10 минут';
            title.replaceChildren();
            headings[index].forEach((line,i) => {
                if (i) {
                    const br = document.createElement('br');
                    br.className='fc-desk-break';
                    title.append(br, ' ');
                }
                title.append(line);
            });
            const logo = new Image();
            logo.src='./figma-salon.png';
            logo.alt='SALON';
            source.replaceChildren(logo);
            card.addEventListener('click',event=>{
                event.preventDefault();
                const dialog=document.createElement('dialog');
                dialog.className='media-sample';
                dialog.setAttribute('aria-label','Образец оформления публикации');
                const info=document.createElement('p');
                info.textContent='В макете показан пример публикации. В блоге студии можно прочитать статью «'+realTitle+'».';
                const read=document.createElement('a');
                read.href=target;
                read.textContent='Открыть статью студии';
                const close=document.createElement('button');
                close.textContent='Закрыть';
                close.onclick=()=>dialog.close();
                dialog.append(info,read,close);
                document.body.append(dialog);
                dialog.addEventListener('close',()=>{dialog.remove();card.focus({preventScroll:true})},{once:true});
                dialog.showModal();
            });
        });
    }
    const main = document.getElementById('fhp-main');
    if (main) {
        const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (!node.parentElement.closest('script,style,svg,textarea')) node.nodeValue = typeset(node.nodeValue);
        }
    }

    function setupPrinciples() {
        const section = document.querySelector('.fhp-principles');
        if (!section) return;
        const slides = JSON.parse(document.querySelector('#fhp-principle-data').textContent);
        for (const slide of slides) { slide.text=typeset(slide.text); slide.title=typeset(slide.title); }
        const title = document.querySelector('#fhp-principle-title');
        const copy = document.querySelector('#fhp-principle-text');
        const images = [...section.querySelectorAll('.fhp-image-track img')];
        const buttons = [...section.querySelectorAll('[data-slide]')];
        let index = 0;
        let start = null;

        // Reserve the tallest title and description so the rest of the page
        // does not jump while the reader scrolls past the carousel.
        function measureCopy() {
            [title, copy].forEach(element => {
                const probe = element.cloneNode(false);
                probe.removeAttribute('id');
                probe.setAttribute('aria-hidden', 'true');
                probe.style.cssText = 'position:absolute;visibility:hidden;min-height:0;width:' + element.offsetWidth + 'px';
                element.parentNode.append(probe);
                const tallest = Math.max(...slides.map((slide, index) => {
                    probe.textContent = element === title ? slide.title : slide.text;
                    probe.classList.toggle('fhp-indent', element === copy && index === 0);
                    return probe.offsetHeight;
                }));
                probe.remove();
                element.style.minHeight = tallest + 'px';
            });
        }
        let lastWidth = 0;
        new ResizeObserver(([entry]) => {
            if (entry.contentRect.width === lastWidth) return;
            lastWidth = entry.contentRect.width;
            measureCopy();
        }).observe(title.parentElement);
        document.fonts.ready.then(measureCopy);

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
            if (section.dataset.index !== undefined) {
                reveal(title);
                reveal(copy);
                images.forEach(img => reveal(img, true));
            }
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
            reveal(slides[current].querySelector('.fc-project-image img'), true);
            reveal(slides[current].querySelector('.fc-slide-foot'));
            const upcoming = slides[(current + 1) % slides.length].querySelector('.fc-project-image img');
            if (upcoming) upcoming.loading = 'eager';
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

        new IntersectionObserver(([entry], observer) => {
            if (!entry.isIntersecting) return;
            const img = slides[1]?.querySelector('.fc-project-image img');
            if (img) img.loading = 'eager';
            observer.disconnect();
        }, {rootMargin: '500px 0px'}).observe(feature);
        startRotation(feature, feature.querySelector('.fc-arrows'), () => move(1), counter);
    }

    setupPrinciples();
    setupProjects();

    function setupBrief(dialog) {
        const form = dialog?.querySelector('form');
        if (!form || !dialog.querySelector('.fc-brief')) return;
        const live = document.body.classList.contains('firsov-studio-live');
        const title = dialog.querySelector('#fhp-contact-title');
        const eyebrow = dialog.querySelector('.fc-brief-label');
        const intro = dialog.querySelector('.fc-brief-intro');
        const answers = dialog.querySelector('.fc-brief-answers');
        const progress = dialog.querySelector('.fc-brief-progress');
        const prev = dialog.querySelector('.fc-brief-back');
        const fields = dialog.querySelector('.fhp-native-form');
        const status = dialog.querySelector('.fhp-form-status');
        const name = form.querySelector('input[type=text]');
        const phone = form.querySelector('input[type=tel]');
        const action = form.querySelector('input[type=submit]');
        const quiz = [
            ['Какой у вас объект?', ['Квартира или апартаменты', 'Загородный дом или вилла', 'Коммерческое помещение', 'Отдельная комната или зона']],
            ['Какова площадь?', ['До 80 м²', 'От 80 до 150 м²', 'От 150 до 300 м²', 'Более 300 м²', 'Пока не знаю']],
            ['Где находится объект?', ['Москва и область', 'Дубай', 'Другой город России', 'Другая страна']],
            ['На каком вы этапе?', ['Выбираю объект', 'Есть план помещения', 'Уже идёт ремонт', 'Отделка готова']],
            ['Что хотите поручить студии?', ['Разработать дизайн-проект', 'Вести проект до завершения ремонта', 'Подобрать мебель и материалы', 'Пока хочу обсудить варианты']]
        ];
        let step = -1;
        const chosen = [];
        function advise() {
            const [kind, area, city, stage, goal] = chosen;
            const space = ['квартиры', 'дома', 'коммерческого пространства', 'отдельной зоны'][kind];
            const region = ['в Москве и области', 'в Дубае', 'в вашем городе', 'за рубежом'][city];
            const start = [
                'На первой встрече сравним планировки объектов и отметим, какие из ваших пожеланий можно реализовать в каждом из них.',
                'Возьмите на встречу план с размерами. По нему обсудим зонирование, расстановку мебели и освещение.',
                'Подготовьте свежие фотографии и строительные чертежи. Сверим уже принятые решения с тем, что ещё можно изменить.',
                'Начнём с фотографий отделки и замеров. Обсудим, какие материалы и предметы в интерьере стоит сохранить.'
            ][stage];
            const title = goal === 2 ? 'Комплектация интерьера' :
                stage === 0 || goal === 3 ? 'Консультация с дизайнером' :
                goal === 1 ? 'Проект с сопровождением' : 'Дизайн-проект интерьера';
            const areaText = area === 4 ? '' : ' площадью ' + quiz[1][1][area].toLowerCase().replace(' м²', '\u00a0м²');
            const task = goal === 2 ? 'обсудим мебель, свет и отделочные материалы' :
                goal === 1 ? 'определим состав проекта и график выездов на объект' :
                kind === 2 ? 'разберём пути гостей и работу команды' :
                'определим состав чертежей и визуализаций';
            return [title, 'Для ' + space + areaText + ' ' + region + ' ' + task + '. ' + start];
        }
        const pane = dialog.querySelector('.fc-brief-body');
        let swapping = false;
        let run = 0;
        const pending = new Set();
        const ease = 'cubic-bezier(.22,.65,.28,1)';
        const animate = (node, frames, duration, easing = ease) => {
            const animation = node.animate(frames, {duration, easing});
            pending.add(animation);
            return animation.finished.catch(() => {}).finally(() => pending.delete(animation));
        };
        function reset() {
            run++;
            pending.forEach(effect => effect.cancel());
            pending.clear();
            swapping = false;
            dialog.removeAttribute('aria-busy');
        }
        function change(next, selection) {
            if (swapping || !dialog.open || dialog.hasAttribute('data-leaving')) return;
            if (selection !== undefined) chosen[step] = selection;
            if (reducedMotion.matches || !pane.animate) {
                paint(next);
                return;
            }
            // Keep the previous content intact while fading it out. Only the
            // active run may update the screen if Escape closes the dialog.
            const id = ++run;
            swapping = true;
            dialog.setAttribute('aria-busy','true');
            const height = dialog.getBoundingClientRect().height;
            animate(pane, [{opacity:1},{opacity:0}], 125, 'ease-in').then(() => {
                if (id !== run || !dialog.open || dialog.hasAttribute('data-leaving')) return;
                paint(next);
                const target = dialog.getBoundingClientRect().height;
                const entering = [animate(pane, [{opacity:0},{opacity:1}], 290)];
                if (Math.abs(height - target) > .5) {
                    entering.push(animate(dialog, [{height:height+'px'}, {height:target+'px'}], 290));
                }
                return Promise.all(entering);
            }).finally(() => {
                if (id === run) reset();
            });
        }
        // An accidental second click must not choose the item appearing
        // beneath the pointer. Keyboard navigation remains independent.
        let lastPointer;
        const isRepeat = event => lastPointer && event.timeStamp - lastPointer.time < 200 &&
            Math.hypot(event.clientX - lastPointer.x, event.clientY - lastPointer.y) < 6;
        pane.addEventListener('mousedown', event => {
            if (isRepeat(event)) event.preventDefault();
        }, true);
        pane.addEventListener('click', event => {
            if (!event.target.closest('.fc-brief-answers button,.fc-brief-back')) return;
            if (swapping || (event.detail && isRepeat(event)) || dialog.hasAttribute('data-leaving')) {
                event.preventDefault();
                event.stopImmediatePropagation();
                if (!swapping) title.focus({preventScroll:true});
            } else if (event.detail) {
                lastPointer = {time:event.timeStamp, x:event.clientX, y:event.clientY};
            }
        }, true);
        reducedMotion.addEventListener('change', () => {
            if (reducedMotion.matches) pending.forEach(effect => effect.finish());
        });
        dialog.addEventListener('brief:close', reset);
        dialog.addEventListener('close', () => { if (!dialog.open) reset(); });
        function paint(next) {
            step = next;
            dialog.scrollTop = 0;
            const question = step >= 0 && step < quiz.length;
            const result = step === quiz.length;
            fields.hidden = question || result;
            prev.hidden = step < 1;
            progress.hidden = !question;
            answers.replaceChildren();
            answers.hidden = !question && !result;
            intro.hidden = question;
            status.textContent = '';
            if (question) {
                eyebrow.textContent = 'Вопрос ' + (step+1) + ' из ' + quiz.length;
                progress.style.setProperty('--done', (step + 1) * 100 / quiz.length + '%');
                title.textContent = quiz[step][0];
                quiz[step][1].forEach((choice, index) => {
                    const option = document.createElement('button');
                    option.type = 'button';
                    option.textContent = choice;
                    option.setAttribute('aria-pressed', String(chosen[step] === index));
                    option.addEventListener('click', () => {
                        change(step+1, index);
                    });
                    answers.append(option);
                });
            } else if (result) {
                eyebrow.textContent = 'Рекомендуемый формат';
                [title.textContent, intro.textContent] = advise();
                const discuss = document.createElement('button');
                discuss.className = 'fc-action';
                discuss.type = 'button';
                discuss.textContent = 'Обсудить проект';
                discuss.addEventListener('click', () => change(quiz.length + 1));
                answers.append(discuss);
            } else {
                eyebrow.textContent = step < 0 ? 'Firsov Studio' : advise()[0];
                title.textContent = 'Обсудить проект';
                intro.textContent = 'Оставьте контакты, чтобы обсудить задачи, сроки и первые шаги.';
            }
            if (dialog.open) {
                title.focus({preventScroll:true});
            }
        }
        prev.addEventListener('click', () => change(step - 1));
        dialog.addEventListener('brief:open', event => {
            chosen.length = 0;
            reset();
            lastPointer = null;
            paint(event.detail ? 0 : -1);
        });
        if (!name || !phone || !action) return;
        form.noValidate = true;
        const rules = [
            [name, 'Имя', 'Как вас зовут?', 'Укажите имя', value => /\p{L}/u.test(value)],
            [phone, 'Телефон', '+7 или код вашей страны', 'Проверьте номер и код страны', value =>
                /^\+?[\d\s().-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ''))]
        ];
        const validate = rules.map(([field, label, placeholder, message, test],i) => {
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
        if (!live) {
            action.type = 'button';
            action.value = 'Проверить данные';
            action.disabled = false;
            const policy = form.querySelector('.popup__policy');
            if (policy) policy.textContent = 'Политика конфиденциальности';
        }
        function check(event) {
            const valid = validate.map(test => test()).every(Boolean);
            if (live && valid) return;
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
        if (!live) {
            action.addEventListener('click', check, true);
            form.addEventListener('keydown', event => {
                if (event.key === 'Enter' && event.target.matches('input')) check(event);
            });
        }
    }
    setupBrief(document.querySelector('#fhp-contact'));


    // Keep the same choice on resize. Native details[name] also works without JS.
    const services = [...document.querySelectorAll('.fc-service')];
    let chosen;
    services.forEach(current => current.querySelector('summary').addEventListener('click', () => { chosen = current; }));
    services.forEach(current => current.addEventListener('toggle', () => {
        if (!current.open) return;
        services.forEach(other => { if (other !== current) other.open = false; });
        const top = current.getBoundingClientRect().top;
        if (chosen === current && (top < 65 || top > innerHeight * .55)) current.scrollIntoView({block:'start',behavior:'instant'});
    }));

    const cards = document.querySelector('.fc-cards');
    const indicator = document.querySelector('.fc-progress i');
    if (cards && indicator) cards.addEventListener('scroll', () => {
        const extent = cards.scrollWidth - cards.clientWidth;
        indicator.style.transform = 'translateX(' + (extent ? 200 * cards.scrollLeft / extent : 0) + '%)';
    }, {passive:true});
})();