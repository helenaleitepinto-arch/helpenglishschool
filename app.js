document.addEventListener('DOMContentLoaded', () => {
    // --- State & Config ---
    const DEFAULT_WEBHOOK_URL = 'https://helenalp-n8n-free.hf.space/webhook/d24d68a9-f48b-4771-9126-65b448079aed/chat';
    let webhookUrl = localStorage.getItem('hes_webhook_url') || DEFAULT_WEBHOOK_URL;

    // Generate or retrieve a session ID for context memory if n8n uses it
    let sessionId = localStorage.getItem('hes_session_id');
    if (!sessionId) {
        sessionId = 'sess_' + Math.random().toString(36).substring(2, 10);
        localStorage.setItem('hes_session_id', sessionId);
    }

    // --- DOM Elements ---
    const chatContainer = document.getElementById('chat-container');
    const chatForm = document.getElementById('chat-form');
    const userInput = document.getElementById('user-input');
    const sendBtn = document.getElementById('send-btn');
    const typingIndicator = document.getElementById('typing-indicator');

    const settingsModal = document.getElementById('settings-modal');
    const openSettingsBtn = document.getElementById('open-settings');
    const closeSettingsBtn = document.getElementById('close-settings');
    const webhookInput = document.getElementById('webhook-url');
    const saveSettingsBtn = document.getElementById('save-settings');

    // Configure marked options for markdown parsing
    if (typeof marked !== 'undefined') {
        marked.setOptions({
            breaks: true,
            gfm: true,
        });
    }

    // --- Event Listeners ---

    // Auto-resize textarea
    userInput.addEventListener('input', function () {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight < 150 ? this.scrollHeight : 150) + 'px';

        if (this.value.trim() !== '') {
            sendBtn.removeAttribute('disabled');
        } else {
            sendBtn.setAttribute('disabled', 'true');
        }
    });

    // Enter to send (Shift+Enter for newline)
    userInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (this.value.trim() !== '') {
                handleSend();
            }
        }
    });

    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleSend();
    });

    sendBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (!sendBtn.hasAttribute('disabled')) {
            handleSend();
        }
    });

    // Settings Modal
    openSettingsBtn.addEventListener('click', () => {
        webhookInput.value = webhookUrl;
        settingsModal.classList.remove('hidden');
    });

    closeSettingsBtn.addEventListener('click', () => {
        settingsModal.classList.add('hidden');
    });

    saveSettingsBtn.addEventListener('click', () => {
        const url = webhookInput.value.trim();
        if (url) {
            webhookUrl = url;
            localStorage.setItem('hes_webhook_url', url);
        } else {
            webhookUrl = DEFAULT_WEBHOOK_URL;
            localStorage.removeItem('hes_webhook_url');
        }
        settingsModal.classList.add('hidden');
    });

    // Close modal on outside click
    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
            settingsModal.classList.add('hidden');
        }
    });

    // --- Main Logic ---

    async function handleSend() {
        const message = userInput.value.trim();
        if (!message) return;

        // Reset input
        userInput.value = '';
        userInput.style.height = 'auto';
        sendBtn.setAttribute('disabled', 'true');

        // Add user message to UI
        appendMessage(message, 'user');

        // Show typing indicator via removing hidden class
        typingIndicator.classList.remove('hidden');
        scrollToBottom();

        try {
            // Call n8n Webhook
            const response = await fetch(webhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                // n8n Chat Webhook standard structure expects chatInput by default
                body: JSON.stringify({
                    chatInput: message,
                    sessionId: sessionId
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP Error: ${response.status}`);
            }

            // n8n returns standard JSON or exact text depending on configuration
            const data = await response.json();

            // Handle common response formats from n8n 
            let botText = "I'm sorry, I couldn't process the response format.";
            if (data.output) {
                botText = data.output;
            } else if (data.text) {
                botText = data.text;
            } else if (data.message) {
                botText = data.message;
            } else if (Array.isArray(data) && data.length > 0 && data[0].output) {
                botText = data[0].output;
            } else if (typeof data === 'string') {
                botText = data;
            } else {
                botText = JSON.stringify(data); // fallback to see payload
            }

            typingIndicator.classList.add('hidden');
            appendMessage(botText, 'ai');

        } catch (error) {
            console.error('Webhook Error:', error);
            typingIndicator.classList.add('hidden');
            appendMessage(`Error: Could not connect to the n8n webhook. Please check your connection or the webhook URL settings. (${error.message})`, 'ai', true);
        }
    }

    function appendMessage(text, sender, isError = false) {
        const wrapper = document.createElement('div');
        wrapper.className = `message-wrapper ${sender}`;

        let innerHTML = '';
        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (sender === 'ai') {
            const parsedText = typeof marked !== 'undefined' ? marked.parse(text) : text;
            const errorClass = isError ? 'error-message' : '';
            innerHTML = `
                <div class="message bot-message ${errorClass}">
                    ${parsedText}
                    <span class="timestamp">${timeStr}</span>
                </div>
            `;
        } else {
            innerHTML = `
                <div class="message user-message">
                    ${escapeHTML(text)}
                    <span class="timestamp">${timeStr} <svg viewBox="0 0 24 24" width="10" height="10" stroke="currentColor" stroke-width="3" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg></span>
                </div>
            `;
        }

        wrapper.innerHTML = innerHTML;

        // Insert right before typing indicator
        chatContainer.insertBefore(wrapper, typingIndicator);
        scrollToBottom();
    }

    function scrollToBottom() {
        const appContainer = document.querySelector('.app-container');
        appContainer.scrollTo({
            top: appContainer.scrollHeight,
            behavior: 'smooth'
        });
    }

    function escapeHTML(str) {
        let div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }
});
