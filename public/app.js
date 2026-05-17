document.addEventListener('DOMContentLoaded', () => {
    const uploadBox = document.getElementById('uploadBox');
    const fileInput = document.getElementById('fileInput');
    const browseBtn = document.getElementById('browseBtn');
    const uploadStatus = document.getElementById('uploadStatus');
    const currentDocText = document.getElementById('currentDocText');
    const chatForm = document.getElementById('chatForm');
    const questionInput = document.getElementById('questionInput');
    const sendBtn = document.getElementById('sendBtn');
    const chatHistory = document.getElementById('chatHistory');

    // Drag and Drop functionality
    uploadBox.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadBox.classList.add('dragover');
    });

    uploadBox.addEventListener('dragleave', () => {
        uploadBox.classList.remove('dragover');
    });

    uploadBox.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadBox.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    // Browse Button functionality
    browseBtn.addEventListener('click', () => {
        fileInput.click();
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length) {
            handleFile(e.target.files[0]);
        }
    });

    async function handleFile(file) {
        if (file.type !== 'application/pdf') {
            showStatus('Error: Please upload a PDF file.', 'error');
            return;
        }

        showStatus('<i class="fa-solid fa-spinner fa-spin"></i> Processing document...', 'loading');
        
        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (response.ok) {
                showStatus(`<i class="fa-solid fa-circle-check"></i> ${data.message} (${data.chunksCount} chunks)`, 'success');
                currentDocText.textContent = `Active Document: ${file.name}`;
                currentDocText.style.color = 'var(--accent)';
                
                // Enable chat
                questionInput.disabled = false;
                sendBtn.disabled = false;
                
                addMessage('System', `Successfully analyzed "${file.name}". You can now ask questions about it!`, 'system');
            } else {
                showStatus(`<i class="fa-solid fa-circle-exclamation"></i> Error: ${data.error}`, 'error');
            }
        } catch (error) {
            showStatus('<i class="fa-solid fa-circle-exclamation"></i> Upload failed. Check console.', 'error');
            console.error(error);
        }
    }

    function showStatus(html, type) {
        uploadStatus.innerHTML = html;
        uploadStatus.className = `status-message ${type}`;
    }

    // Chat Functionality
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const question = questionInput.value.trim();
        if (!question) return;

        // Clear input and add user message
        questionInput.value = '';
        addMessage('User', question, 'user');

        // Add typing indicator
        const typingId = addTypingIndicator();

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ question })
            });

            const data = await response.json();
            
            // Remove typing indicator
            removeElement(typingId);

            if (response.ok) {
                addMessage('AI', data.answer, 'ai');
            } else {
                addMessage('System', `Error: ${data.error}`, 'error');
            }
        } catch (error) {
            removeElement(typingId);
            addMessage('System', 'Failed to communicate with the server.', 'error');
            console.error(error);
        }
    });

    function addMessage(sender, text, type) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}-message`;
        
        const bubble = document.createElement('div');
        bubble.className = 'message-bubble';
        
        // Convert basic markdown-like linebreaks to br
        bubble.innerHTML = text.replace(/\n/g, '<br>');
        
        messageDiv.appendChild(bubble);
        chatHistory.appendChild(messageDiv);
        
        scrollToBottom();
    }

    function addTypingIndicator() {
        const id = 'typing-' + Date.now();
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ai-message';
        messageDiv.id = id;
        
        const bubble = document.createElement('div');
        bubble.className = 'message-bubble';
        bubble.innerHTML = `
            <div class="typing-indicator">
                <span></span><span></span><span></span>
            </div>
        `;
        
        messageDiv.appendChild(bubble);
        chatHistory.appendChild(messageDiv);
        scrollToBottom();
        
        return id;
    }

    function removeElement(id) {
        const el = document.getElementById(id);
        if (el) {
            el.remove();
        }
    }

    function scrollToBottom() {
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }
});
