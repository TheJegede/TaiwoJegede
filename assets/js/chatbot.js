// Shared by the desk phone, contact button and written portfolio.
(() => {
    const endpoint = 'https://portfolio-chatbot.taiwo-jegede.workers.dev';
    const destinations = new Map([
        ['case-usnh', 'AI Systems Developer at USNH'],
        ['case-goalwright', 'Goalwright case study'],
        ['case-agroadvisor', 'AgroAdvisor AR case study'],
    ]);
    document.body.insertAdjacentHTML('beforeend', `
        <button type="button" id="chat-bubble" aria-haspopup="dialog" aria-label="Chat with Taiwo’s AI assistant"><i class="ph ph-chat-circle-dots" aria-hidden="true"></i></button>
        <dialog id="chat-panel" aria-labelledby="chat-title" hidden>
            <header><strong id="chat-title">Taiwo’s AI assistant</strong>
                <button id="chat-close-btn" type="button" aria-label="Close chat"><i class="ph ph-x" aria-hidden="true"></i></button>
            </header>
            <div id="chat-messages" role="log" aria-label="Chat messages"></div>
            <div id="chat-suggestions">
                <button class="chip" data-q="What is Taiwo’s role at USNH?">Role at USNH</button>
                <button class="chip" data-q="How does Goalwright check a draft?">Goalwright</button>
                <button class="chip" data-q="What did Taiwo learn from testing AgroAdvisor AR?">AgroAdvisor AR</button>
                <button class="chip" data-q="What is Taiwo working on now?">Current work</button>
                <button class="chip" data-q="Which AWS services has he used?">AWS</button>
            </div>
            <form id="chat-form">
                <input id="chat-input" placeholder="Ask about Taiwo’s work…" aria-label="Your question" maxlength="500" autocomplete="off" required autofocus>
                <button id="chat-send" aria-label="Send question"><i class="ph ph-paper-plane-tilt" aria-hidden="true"></i></button>
            </form>
        </dialog>`);

    document.querySelector('.ed-header .sound-toggle')?.before(/** @type {HTMLButtonElement} */ (document.querySelector('#chat-bubble')));
    const panel = /** @type {HTMLDialogElement} */ (document.querySelector('#chat-panel'));
    const messages = /** @type {HTMLElement} */ (document.querySelector('#chat-messages'));
    const input = /** @type {HTMLInputElement} */ (document.querySelector('#chat-input'));
    const send = /** @type {HTMLButtonElement} */ (document.querySelector('#chat-send'));
    const suggestions = /** @type {HTMLElement} */ (document.querySelector('#chat-suggestions'));
    /** @param {string} name */
    const sound = name => window.studioSound?.play(name);

    function open() {
        panel.hidden = false;
        panel.showModal();
        sound('open');
    }
    document.querySelectorAll('#chat-bubble, .ask-ai').forEach(button => { button.addEventListener('click', open); });
    document.querySelector('#chat-close-btn')?.addEventListener('click', () => panel.close());
    panel.onclose = () => {
        panel.hidden = true;
        sound('close');
    };

    /** @param {string} text @param {string} role @param {string[]} ids */
    function message(text, role = 'bot', ids = []) {
        const el = document.createElement('div');
        el.className = `chat-msg chat-msg--${role}`;
        el.textContent = text;
        const links = document.createElement('div');
        links.className = 'chat-case-studies';
        for (const id of new Set(Array.isArray(ids) ? ids : [])) {
            const label = destinations.get(id);
            if (!label) continue;
            const link = document.createElement('a');
            link.href = document.getElementById(id) ? `#${id}` : `about.html#${id}`;
            link.textContent = label;
            link.onclick = event => {
                if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) panel.close();
            };
            links.append(link);
        }
        if (links.childElementCount) el.append(links);
        messages.append(el);
        messages.scrollTop = messages.scrollHeight;
        return el;
    }

    message('What would you like to know about Taiwo? I can help with his projects, roles and skills.');
    /** @param {string} question */
    async function ask(question) {
        if (!question || send.disabled) return;
        suggestions.hidden = true;
        input.value = '';
        send.disabled = true;
        message(question, 'user');
        sound('send');
        const pending = message('Thinking…');
        try {
            const response = await fetch(endpoint, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question }), signal: AbortSignal.timeout(30000),
            });
            const data = await response.json();
            if (!response.ok || !data.answer) throw new Error('No answer');
            pending.remove();
            message(data.answer, 'bot', data.caseStudyIds);
            if (panel.open) sound('receive');
        } catch {
            pending.textContent = 'I couldn’t answer that. Try again or email jegedetaiwo95@gmail.com.';
            if (!input.value) input.value = question;
        } finally {
            send.disabled = false;
            if (panel.open) input.focus();
        }
    }
    for (const button of suggestions.querySelectorAll('button')) {
        button.onclick = () => ask(button.dataset.q ?? '');
    }
    /** @type {HTMLFormElement} */ (document.querySelector('#chat-form')).onsubmit = event => {
        event.preventDefault();
        ask(input.value.trim());
    };
})();
