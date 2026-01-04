console.log("Fallback chat room script loaded");

// Get room name from URL
const pathParts = window.location.pathname.split('/');
const roomName = pathParts[pathParts.length - 2] || 'default';
console.log("Room name:", roomName);

// Get DOM elements
const chatLog = document.querySelector("#chatLog");
const chatMessageInput = document.querySelector("#messageInput");
const chatMessageSend = document.querySelector(".send-btn");

// Connection status
let isWebSocketSupported = false;
let pollingInterval = null;

// Check if we're in simple chat mode (HTTP-based)
function isSimpleChatMode() {
    return window.location.pathname.includes('/simple/');
}

// Add message to chat log
function addChatMessage(username, message, timestamp = null) {
    if (!chatLog) return;
    
    const messageDiv = document.createElement("div");
    messageDiv.className = "message";
    
    const messageHeader = document.createElement("div");
    messageHeader.className = "message-header";
    
    const messageAuthor = document.createElement("div");
    messageAuthor.className = "message-author";
    messageAuthor.textContent = username;
    
    const messageTime = document.createElement("div");
    messageTime.className = "message-time";
    messageTime.textContent = timestamp || new Date().toLocaleTimeString();
    
    messageHeader.appendChild(messageAuthor);
    messageHeader.appendChild(messageTime);
    
    const messageContent = document.createElement("div");
    messageContent.className = "message-content";
    messageContent.textContent = message;
    
    messageDiv.appendChild(messageHeader);
    messageDiv.appendChild(messageContent);
    
    chatLog.appendChild(messageDiv);
    chatLog.scrollTop = chatLog.scrollHeight;
}

// Add system message
function addSystemMessage(message) {
    if (!chatLog) return;
    
    const messageElement = document.createElement('div');
    messageElement.classList.add('system-message');
    
    messageElement.innerHTML = `
        <i class="fas fa-info-circle"></i>
        ${message}
    `;
    
    chatLog.appendChild(messageElement);
    chatLog.scrollTop = chatLog.scrollHeight;
}

// Try WebSocket connection
function tryWebSocketConnection() {
    if (isSimpleChatMode()) {
        console.log("Simple chat mode detected, using HTTP polling");
        startHTTPPolling();
        return false;
    }
    
    const safeRoomName = roomName.replace(/ /g, '-');
    const wsUrl = `ws://127.0.0.1:8002/ws/chat/${safeRoomName}/`;
    console.log("Attempting WebSocket connection to:", wsUrl);
    
    try {
        const chatSocket = new WebSocket(wsUrl);
        
        chatSocket.onopen = function(e) {
            console.log("WebSocket connection successful");
            isWebSocketSupported = true;
            addSystemMessage("Connected via WebSocket - Real-time chat enabled!");
            
            // Clear polling if it was running
            if (pollingInterval) {
                clearInterval(pollingInterval);
                pollingInterval = null;
            }
        };
        
        chatSocket.onmessage = function(e) {
            const data = JSON.parse(e.data);
            console.log("WebSocket message received:", data);
            
            if (data.type === 'chat_message') {
                addChatMessage(data.user, data.message);
            }
        };
        
        chatSocket.onclose = function(e) {
            console.log("WebSocket connection closed");
            if (isWebSocketSupported) {
                addSystemMessage("WebSocket connection lost - Falling back to HTTP polling");
                isWebSocketSupported = false;
                startHTTPPolling();
            }
        };
        
        chatSocket.onerror = function(err) {
            console.log("WebSocket connection failed:", err);
            if (!isWebSocketSupported) {
                addSystemMessage("WebSocket not available - Using HTTP polling");
                startHTTPPolling();
            }
        };
        
        // Set timeout for WebSocket connection
        setTimeout(() => {
            if (!isWebSocketSupported && chatSocket.readyState === WebSocket.CONNECTING) {
                console.log("WebSocket connection timeout - Falling back to HTTP");
                chatSocket.close();
                startHTTPPolling();
            }
        }, 3000);
        
        return chatSocket;
        
    } catch (error) {
        console.log("WebSocket error:", error);
        startHTTPPolling();
        return null;
    }
}

// HTTP Polling fallback
function startHTTPPolling() {
    if (pollingInterval) return; // Already polling
    
    console.log("Starting HTTP polling for messages");
    addSystemMessage("HTTP polling mode - Messages refresh every 10 seconds");
    
    // Initial message load
    loadMessages();
    
    // Set up polling
    pollingInterval = setInterval(loadMessages, 10000);
}

// Load messages via HTTP
async function loadMessages() {
    try {
        const response = await fetch(`/chat/api/messages/${roomName}/`);
        if (response.ok) {
            const data = await response.json();
            const messages = data.messages || [];
            
            // Clear existing messages and reload
            if (chatLog) {
                const existingMessages = chatLog.querySelectorAll('.message');
                existingMessages.forEach(msg => msg.remove());
                
                // Add all messages
                messages.forEach(msg => {
                    addChatMessage(msg.username, msg.content, msg.timestamp);
                });
            }
        }
    } catch (error) {
        console.log("Error loading messages:", error);
    }
}

// Send message function
function sendMessage(messageText) {
    if (!messageText.trim()) return;
    
    if (isSimpleChatMode()) {
        // Use form submission for simple chat
        const form = document.querySelector('.message-form');
        if (form) {
            form.submit();
        }
    } else if (isWebSocketSupported) {
        // Send via WebSocket
        // This would be handled by the WebSocket connection
        console.log("Sending via WebSocket:", messageText);
    } else {
        // Send via HTTP POST
        fetch(`/chat/send/${roomName}/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'X-CSRFToken': getCookie('csrftoken')
            },
            body: `message=${encodeURIComponent(messageText)}`
        }).then(() => {
            // Reload messages after sending
            setTimeout(loadMessages, 500);
        }).catch(error => {
            console.log("Error sending message:", error);
        });
    }
}

// Get CSRF token
function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    console.log("Initializing chat...");
    
    // Try WebSocket first
    tryWebSocketConnection();
    
    // Set up message sending
    if (chatMessageSend && chatMessageInput) {
        chatMessageSend.addEventListener('click', function() {
            const message = chatMessageInput.value.trim();
            if (message) {
                sendMessage(message);
                chatMessageInput.value = '';
            }
        });
        
        chatMessageInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                const message = chatMessageInput.value.trim();
                if (message) {
                    sendMessage(message);
                    chatMessageInput.value = '';
                }
            }
        });
    }
    
    // Focus on input
    if (chatMessageInput) {
        chatMessageInput.focus();
    }
});
