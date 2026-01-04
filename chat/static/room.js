console.log("Enhanced chat room script loaded");

// Global variables
let roomName;
let chatLog;
let chatMessageInput;
let chatMessageSend;
let onlineUsersSelector;
let onlineCount;
let connectionStatus;
let fileInput;
let fileButton;

// Screen sharing variables
let screenShareStream = null;
let screenSharePeerConnection = null;
let isScreenSharing = false;

// Voice recording variables
let voiceMediaRecorder = null;
let voiceAudioChunks = [];
let voiceRecordingStartTime = null;
let voiceRecordingTimer = null;
let voiceRecordingStream = null;
let isVoiceRecording = false;
let voiceRecordingPaused = false;
let voiceAudioContext = null;
let voiceAnalyser = null;
let voiceAnimationId = null;

// Wait for DOM to be fully loaded
document.addEventListener('DOMContentLoaded', function() {
    console.log("DOM Content Loaded - Initializing chat...");
    
    // Create call modal dynamically if it doesn't exist
    createCallModalIfMissing();
    
    // Get DOM elements with error checking
    console.log("=== Room Name Debug ===");
    const roomNameElement = document.getElementById('roomName');
    console.log("roomNameElement found:", roomNameElement);
    
    chatLog = document.querySelector("#chatLog");
    chatMessageInput = document.querySelector("#chatMessageInput");
    chatMessageSend = document.querySelector("#chatMessageSend");
    onlineUsersSelector = document.querySelector("#onlineUsersSelector");
    onlineCount = document.querySelector("#onlineCount");
    connectionStatus = document.querySelector("#connectionStatus");
    fileInput = document.querySelector("#fileInput");
    fileButton = document.querySelector("#fileButton");
    
    // Debug: Check if all elements exist
    console.log("DOM Elements:", {
        chatLog: !!chatLog,
        chatMessageInput: !!chatMessageInput,
        chatMessageSend: !!chatMessageSend,
        onlineUsersSelector: !!onlineUsersSelector,
        onlineCount: !!onlineCount,
        connectionStatus: !!connectionStatus
    });
    
    // Additional debugging for chat log
    if (chatLog) {
        console.log("Chat log element found:", chatLog);
        console.log("Chat log current children:", chatLog.children.length);
    } else {
        console.error("Chat log element NOT found!");
        console.log("Looking for elements with 'chat' in ID:", document.querySelectorAll('[id*="chat"]'));
    }

if (!roomNameElement) {
        console.error("Room name element not found!");
        console.log("Available elements with 'room' in ID:", document.querySelectorAll('[id*="room"]'));
    } else {
        console.log("roomNameElement content:", roomNameElement.textContent);
        try {
            roomName = JSON.parse(roomNameElement.textContent);
            console.log("Parsed roomName:", roomName);
        } catch (error) {
            console.error("Error parsing roomName:", error);
            roomName = roomNameElement.textContent;
            console.log("Using raw roomName:", roomName);
        }
        
        // Initialize WebSocket connection immediately after room name is set
        console.log("Room name available, initializing WebSocket connection...");
        connect();
    }
    
    // focus 'chatMessageInput' when user opens the page
    if (chatMessageInput) {
        chatMessageInput.focus();

        // submit if the user presses the enter key
        chatMessageInput.onkeyup = function(e) {
            if (e.keyCode === 13) {  // enter key
                e.preventDefault();
                chatMessageSend.click();
            }
        };
    } else {
        console.error("Chat message input element not found!");
    }

    // Debug: Check if all elements exist
    console.log("DOM Elements:", {
        chatLog: !!chatLog,
        chatMessageInput: !!chatMessageInput,
        chatMessageSend: !!chatMessageSend,
        onlineUsersSelector: !!onlineUsersSelector,
        onlineCount: !!onlineCount,
        connectionStatus: !!connectionStatus
    });
    
    // Initialize WebSocket connection when page loads
    console.log("DOM loaded, initializing WebSocket connection...");
    connect();

    // Add scroll event listener
    if (chatLog) {
        chatLog.addEventListener('scroll', updateScrollButton);
    }

    // Add scroll-to-bottom button click handler
    const scrollBtn = document.getElementById('scrollToBottom');
    if (scrollBtn) {
        scrollBtn.addEventListener('click', scrollToBottom);
    }

    // Enhanced message sending to handle private messages
    if (chatMessageSend) {
        chatMessageSend.onclick = function() {
            console.log("Send button clicked");
            if (!chatMessageInput) {
                console.error("Chat message input element not found!");
                return;
            }
            const message = chatMessageInput.value.trim();
            console.log("Message:", message);
            
            if (message.length === 0) {
                console.log("Empty message, not sending");
                return;
            }
            
            console.log("WebSocket state:", chatSocket ? chatSocket.readyState : "null");
            console.log("WebSocket.OPEN constant:", WebSocket.OPEN);
            
            if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
                if (currentPrivateChatUser) {
                    // Send private message
                    console.log("Sending private message to:", currentPrivateChatUser);
                    sendPrivateMessage(currentPrivateChatUser, message);
                } else {
                    // Send public message
                    console.log("Sending public message via WebSocket");
                    const messageData = JSON.stringify({
                        "message": message,
                        "type": "public"
                    });
                    console.log("Message data:", messageData);
                    chatSocket.send(messageData);
                    console.log("Public message sent to WebSocket");
                    
                    // Immediately show the sent message to the sender
                    addChatMessage("You", message);
                }
                chatMessageInput.value = "";
                console.log("Message input cleared");
            } else {
                console.log("WebSocket not ready, state:", chatSocket ? chatSocket.readyState : "null");
                addSystemMessage("Connection not ready. Please wait...");
            }
        };
    } else {
        console.error("Send button element not found!");
    }

    // File button event listener
    console.log("Looking for file button:", fileButton);
    if (fileButton) {
        fileButton.onclick = function() {
            console.log("File button clicked");
            if (fileInput) {
                fileInput.click();
            } else {
                console.error("File input element not found!");
            }
        };
    } else {
        console.error("File button element not found!");
        console.log("Available buttons:", document.querySelectorAll('button'));
    }

    // File input event listener
    if (fileInput) {
        fileInput.onchange = function(e) {
            console.log("File selected:", e.target.files[0]);
            const file = e.target.files[0];
            if (file) {
                handleFileUpload(file);
            }
        };
    } else {
        console.error("File input element not found!");
    }

    // Add typing indicator event listener
    if (chatMessageInput) {
        chatMessageInput.addEventListener('input', function() {
            clearTimeout(typingTimeout);
            
            if (!isTyping && chatMessageInput.value.trim().length > 0) {
                isTyping = true;
                // Send typing indicator
                if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
                    chatSocket.send(JSON.stringify({
                        "type": "typing",
                        "is_typing": true
                    }));
                }
            }
            
            typingTimeout = setTimeout(() => {
                isTyping = false;
                // Send stop typing indicator
                if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
                    chatSocket.send(JSON.stringify({
                        "type": "typing",
                        "is_typing": false
                    }));
                }
            }, 1000);
        });
    }

    // Add screen share button event listener
    const screenShareBtn = document.getElementById('screenShareBtn');
    if (screenShareBtn) {
        screenShareBtn.addEventListener('click', toggleScreenShare);
    }

    // Add voice recording button event listener
    const voiceRecordBtn = document.getElementById('voiceRecordBtn');
    if (voiceRecordBtn) {
        voiceRecordBtn.addEventListener('click', toggleVoiceRecording);
    }

    // Add theme toggle button event listener
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    console.log("Theme toggle button found:", !!themeToggleBtn);
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', toggleTheme);
        console.log("Theme toggle event listener attached");
    } else {
        console.error("Theme toggle button not found!");
    }

    // Initialize theme on page load
    initializeTheme();
    
    // Add global test function for debugging
    window.testTheme = function() {
        console.log("=== Manual Theme Test ===");
        const root = document.documentElement;
        const hasLightTheme = root.classList.contains('light-theme');
        console.log("Current theme classes:", root.className);
        console.log("Has light theme:", hasLightTheme);
        
        // Test theme toggle
        if (hasLightTheme) {
            root.classList.remove('light-theme');
            console.log("Removed light-theme class");
        } else {
            root.classList.add('light-theme');
            console.log("Added light-theme class");
        }
        
        // Update icon
        const themeIcon = document.getElementById('themeIcon');
        if (themeIcon) {
            const newIcon = hasLightTheme ? 'fas fa-moon' : 'fas fa-sun';
            themeIcon.className = newIcon;
            console.log("Changed icon to:", newIcon);
        }
        
        console.log("New theme classes:", root.className);
    };
    
    console.log("Theme toggle test function available: window.testTheme()");

}); // Close DOMContentLoaded event listener


// Create call modal dynamically if it doesn't exist
function createCallModalIfMissing() {
    console.log("=== Creating Call Modal If Missing ===");
    
    // Check if call modal already exists
    const existingModal = document.getElementById('callModal');
    if (existingModal) {
        console.log("Call modal already exists");
        return;
    }
    
    console.log("Creating call modal dynamically...");
    
    // Create call modal HTML
    const callModalHTML = `
        <div class="call-modal" id="callModal" style="display: none;">
            <div class="call-container">
                <div class="call-header">
                    <h3 id="callTitle">Voice Call</h3>
                    <div class="call-status" id="callStatus">Connecting...</div>
                </div>
                
                <div class="call-video-container" id="callVideoContainer">
                    <div class="call-video">
                        <video id="localVideo" autoplay muted playsinline style="display: none;"></video>
                        <div class="call-video-placeholder" id="localVideoPlaceholder">
                            <i class="fas fa-user"></i> You
                        </div>
                    </div>
                    <div class="call-video">
                        <video id="remoteVideo" autoplay playsinline style="display: none;"></video>
                        <div class="call-video-placeholder" id="remoteVideoPlaceholder">
                            <i class="fas fa-user"></i> <span id="remoteUserName">User</span>
                        </div>
                    </div>
                </div>
                
                <div class="call-controls">
                    <button class="call-control-btn mute" id="muteBtn" onclick="toggleMute()">
                        <i class="fas fa-microphone"></i>
                        <span>Mute</span>
                    </button>
                    <button class="call-control-btn" id="videoBtn" onclick="toggleVideo()" style="display: none;">
                        <i class="fas fa-video"></i>
                        <span>Video</span>
                    </button>
                    <button class="call-control-btn end-call" onclick="endCall()">
                        <i class="fas fa-phone-slash"></i>
                        <span>End Call</span>
                    </button>
                </div>
            </div>
        </div>
    `;
    
    // Add to body
    document.body.insertAdjacentHTML('beforeend', callModalHTML);
    
    // Verify creation
    const createdModal = document.getElementById('callModal');
    console.log("Call modal created successfully:", !!createdModal);
    
    if (createdModal) {
        console.log("All call modal elements should now be available");
    } else {
        console.error("Failed to create call modal");
    }
}

// Enhanced user management functions
function onlineUsersSelectorAdd(username) {
    console.log("Adding user to selector:", username);
    if (document.querySelector(".user-item[data-username='" + username + "']")) {
        console.log("User already exists:", username);
        return;
    }
    
    const userDiv = document.createElement("div");
    userDiv.className = "user-item";
    userDiv.setAttribute("data-username", username);
    
    userDiv.innerHTML = `
        <div class="user-avatar">
            <i class="fas fa-user-circle"></i>
        </div>
        <div class="user-info">
            <div class="user-name">${username}</div>
            <div class="user-status online">
                <i class="fas fa-circle"></i>
                Online
            </div>
        </div>
        <div class="user-actions">
            <button class="call-btn voice-call" onclick="startVoiceCall('${username}')" title="Voice Call">
                <i class="fas fa-phone"></i>
            </button>
            <button class="call-btn video-call" onclick="startVideoCall('${username}')" title="Video Call">
                <i class="fas fa-video"></i>
            </button>
        </div>
    `;
    
    userDiv.onclick = function(e) {
        // Don't start private chat if clicking on call buttons
        if (!e.target.closest('.user-actions')) {
            startPrivateChat(username);
        }
    };
    
    console.log("Appending user to DOM:", username);
    onlineUsersSelector.appendChild(userDiv);
    updateOnlineCount();
    console.log("User added successfully:", username);
}

function onlineUsersSelectorRemove(username) {
    const userItem = document.querySelector(".user-item[data-username='" + username + "']");
    if (userItem !== null) {
        userItem.remove();
        updateOnlineCount();
    }
}

function updateOnlineCount() {
    if (!onlineUsersSelector || !onlineCount) {
        console.warn("Online count elements not found");
        return;
    }
    const count = onlineUsersSelector.children.length;
    onlineCount.textContent = count;
}

function updateConnectionStatus(connected) {
    if (!connectionStatus) {
        console.warn("Connection status element not found");
        return;
    }
    
    const statusIcon = connectionStatus.querySelector("i");
    const statusText = connectionStatus.querySelector("span");
    
    if (connected) {
        statusIcon.className = "fas fa-circle text-success";
        statusText.textContent = "Connected";
    } else {
        statusIcon.className = "fas fa-circle text-danger pulse";
        statusText.textContent = "Reconnecting...";
    }
}

function addSystemMessage(message, type = 'info') {
    const chatLog = document.querySelector('#chatLog');
    const messageElement = document.createElement('div');
    messageElement.classList.add('system-message', `system-${type}`);
    
    const icon = type === 'warning' ? 'exclamation-triangle' : 'info-circle';
    
    messageElement.innerHTML = `
        <i class="fas fa-${icon}"></i>
        ${message}
    `;
    
    document.querySelector('#chatLog').appendChild(messageElement);
    chatLog.scrollTop = chatLog.scrollHeight;
}

function addAIMessage(message) {
    const chatLog = document.querySelector('#chatLog');
    const messageElement = document.createElement('div');
    messageElement.classList.add('message', 'ai-message');
    
    messageElement.innerHTML = `
        <div class="message-header">
            <i class="fas fa-robot"></i>
            <span class="message-author">AI Assistant</span>
            <span class="message-time">${new Date().toLocaleTimeString()}</span>
        </div>
        <div class="message-content">${message}</div>
    `;
    
    document.querySelector('#chatLog').appendChild(messageElement);
    chatLog.scrollTop = chatLog.scrollHeight;
}

function addChatMessage(username, message, isPrivate = false, isOutgoing = false) {
    console.log("=== addChatMessage Called ===");
    console.log("Username:", username);
    console.log("Message:", message);
    console.log("Is private:", isPrivate);
    console.log("Is outgoing:", isOutgoing);
    
    // Get chat log element dynamically if not available
    const chatLogElement = chatLog || document.querySelector("#chatLog");
    console.log("Chat log element:", chatLogElement);
    
    if (!chatLogElement) {
        console.warn("Chat log element not found");
        return;
    }
    
    const isYou = username === "You";
    const messageDiv = document.createElement("div");
    messageDiv.className = "message" + (isYou ? " you" : " other") + (isPrivate ? " private-message" : "");
    
    const messageHeader = document.createElement("div");
    messageHeader.className = "message-header";
    
    const messageAuthor = document.createElement("div");
    messageAuthor.className = "message-author";
    messageAuthor.textContent = username;
    
    const messageTime = document.createElement("div");
    messageTime.className = "message-time";
    messageTime.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageHeader.appendChild(messageAuthor);
    messageHeader.appendChild(messageTime);
    
    const messageContent = document.createElement("div");
    messageContent.className = "message-content";
    messageContent.textContent = message;
    
    messageDiv.appendChild(messageHeader);
    messageDiv.appendChild(messageContent);
    
    // Add reactions container
    const reactionsContainer = document.createElement("div");
    reactionsContainer.className = "message-reactions";
    reactionsContainer.id = `reactions-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    messageDiv.appendChild(reactionsContainer);
    
    // Add message actions (edit/delete) for own messages
    if (isYou) {
        const messageActions = document.createElement("div");
        messageActions.className = "message-actions";
        
        // Edit button
        const editBtn = document.createElement("button");
        editBtn.className = "message-action-btn edit-btn";
        editBtn.innerHTML = '<i class="fas fa-edit"></i>';
        editBtn.title = "Edit message";
        editBtn.onclick = () => editMessage(messageDiv, message);
        
        // Delete button
        const deleteBtn = document.createElement("button");
        deleteBtn.className = "message-action-btn delete-btn";
        deleteBtn.innerHTML = '<i class="fas fa-trash"></i>';
        deleteBtn.title = "Delete message";
        deleteBtn.onclick = () => deleteMessage(messageDiv);
        
        messageActions.appendChild(editBtn);
        messageActions.appendChild(deleteBtn);
        messageDiv.appendChild(messageActions);
    }
    
    // Add reaction button
    const reactionBtn = document.createElement("button");
    reactionBtn.className = "reaction-btn";
    reactionBtn.innerHTML = '<i class="fas fa-smile"></i>';
    reactionBtn.title = "Add reaction";
    reactionBtn.onclick = () => showReactionPicker(reactionsContainer, username, message);
    messageDiv.appendChild(reactionBtn);
    
    // Add message metadata
    const messageMeta = document.createElement("div");
    messageMeta.className = "message-meta";
    messageMeta.innerHTML = `
        <span class="message-id" data-message-id="${Date.now()}-${Math.random().toString(36).substr(2, 9)}"></span>
        <span class="message-timestamp" data-timestamp="${Date.now()}"></span>
    `;
    messageDiv.appendChild(messageMeta);
    
    console.log("Appending message to chat log");
    chatLogElement.appendChild(messageDiv);
    console.log("Message added, scrolling to bottom");
    
    // Scroll to bottom
    if (chatLogElement) {
        chatLogElement.scrollTop = chatLogElement.scrollHeight;
    }
}

function scrollToBottom() {
    if (!chatLog) {
        console.warn("Chat log element not found for scrolling");
        return;
    }
    
    // Smooth scroll to bottom
    setTimeout(() => {
        chatLog.scrollTo({
            top: chatLog.scrollHeight,
            behavior: 'smooth'
        });
        
        // Hide scroll-to-bottom button when at bottom
        const scrollBtn = document.getElementById('scrollToBottom');
        if (scrollBtn) {
            scrollBtn.classList.remove('visible');
        }
    }, 100);
}

// Check if user is at bottom of chat
function isAtBottom() {
    if (!chatLog) return true;
    return chatLog.scrollHeight - chatLog.scrollTop <= chatLog.clientHeight + 50;
}

// Show/hide scroll-to-bottom button based on scroll position
function updateScrollButton() {
    if (!chatLog) return;
    
    const scrollBtn = document.getElementById('scrollToBottom');
    if (!scrollBtn) return;
    
    if (isAtBottom()) {
        scrollBtn.classList.remove('visible');
    } else {
        scrollBtn.classList.add('visible');
    }
}

// Enhanced message adding with scroll management
function addMessageWithScroll(messageElement) {
    if (!chatLog) return;
    
    const wasAtBottom = isAtBottom();
    chatLog.appendChild(messageElement);
    
    // Only auto-scroll if user was already at bottom
    if (wasAtBottom) {
        scrollToBottom();
    } else {
        // Show scroll button if new message and not at bottom
        updateScrollButton();
    }
}

// focus 'chatMessageInput' when user opens the page
if (chatMessageInput) {
    chatMessageInput.focus();

    // submit if the user presses the enter key
    chatMessageInput.onkeyup = function(e) {
        if (e.keyCode === 13) {  // enter key
            e.preventDefault();
            chatMessageSend.click();
        }
    };
} else {
    console.error("Chat message input element not found!");
}

// Private chat functionality
let currentPrivateChatUser = null;
let typingTimeout = null;
let isTyping = false;

function startPrivateChat(username) {
    currentPrivateChatUser = username;
    chatMessageInput.placeholder = `Private message to ${username}...`;
    chatMessageInput.focus();
    addSystemMessage(`Started private chat with ${username}. Type your message and press Enter.`);
}

function switchToPublicChat() {
    currentPrivateChatUser = null;
    chatMessageInput.placeholder = "Type your message... (Press Enter to send)";
    chatMessageInput.focus();
    addSystemMessage("Switched to public chat. All messages will be visible to everyone in the room.");
}

// File upload functionality
function handleFileUpload() {
    const file = fileInput.files[0];
    if (!file) return;
    
    // Check file type and size
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
        addSystemMessage("Invalid file type. Please upload images (JPG, PNG, GIF, WebP) or PDF files only.", "error");
        return;
    }
    
    // Check file size (max 5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
        addSystemMessage("File too large. Please upload files smaller than 5MB.", "error");
        return;
    }
    
    // Read and send file
    const reader = new FileReader();
    reader.onload = function(e) {
        const fileData = {
            name: file.name,
            type: file.type,
            size: file.size,
            data: e.target.result
        };
        
        if (currentPrivateChatUser) {
            sendPrivateFile(currentPrivateChatUser, fileData);
        } else {
            sendPublicFile(fileData);
        }
        
        // Clear file input
        fileInput.value = '';
    };
    
    reader.readAsDataURL(file);
}

function sendPublicFile(fileData) {
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        const messageData = JSON.stringify({
            "message": `Shared file: ${fileData.name}`,
            "file": fileData,
            "type": "public_file"
        });
        chatSocket.send(messageData);
        console.log("Public file sent:", fileData.name);
        
        // Show file message immediately
        addFileMessage("You", fileData, "public");
    }
}

function sendPrivateFile(targetUser, fileData) {
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        const messageData = JSON.stringify({
            "message": `Shared file: ${fileData.name}`,
            "target_user": targetUser,
            "file": fileData,
            "type": "private_file"
        });
        chatSocket.send(messageData);
        console.log(`Private file sent to ${targetUser}:`, fileData.name);
        
        // Show file message immediately
        addFileMessage("You", fileData, "private", targetUser);
    }
}

function addFileMessage(fromUser, fileData, messageType, targetUser = null) {
    if (!chatLog) return;
    
    const messageDiv = document.createElement("div");
    messageDiv.className = "message" + (messageType === "private" ? " private-message" : "");
    
    const messageHeader = document.createElement("div");
    messageHeader.className = "message-header";
    
    const messageAuthor = document.createElement("div");
    messageAuthor.className = "message-author";
    messageAuthor.textContent = fromUser + (messageType === "private" ? ` to ${targetUser} (Private)` : "");
    
    const messageTime = document.createElement("div");
    messageTime.className = "message-time";
    messageTime.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageHeader.appendChild(messageAuthor);
    messageHeader.appendChild(messageTime);
    
    const messageContent = document.createElement("div");
    messageContent.className = "message-content";
    
    if (fileData.type.startsWith('image/')) {
        // Display image
        const img = document.createElement("img");
        img.src = fileData.data;
        img.alt = fileData.name;
        img.style.maxWidth = "100%";
        img.style.maxHeight = "300px";
        img.style.borderRadius = "8px";
        img.style.cursor = "pointer";
        img.onclick = () => window.open(fileData.data, '_blank');
        
        const fileInfo = document.createElement("div");
        fileInfo.style.marginTop = "8px";
        fileInfo.innerHTML = `<small><i class="fas fa-image"></i> ${fileData.name} (${formatFileSize(fileData.size)})</small>`;
        
        messageContent.appendChild(img);
        messageContent.appendChild(fileInfo);
    } else if (fileData.type === 'application/pdf') {
        // Display PDF preview
        const pdfPreview = document.createElement("div");
        pdfPreview.style.padding = "16px";
        pdfPreview.style.background = "#f8f9fa";
        pdfPreview.style.borderRadius = "8px";
        pdfPreview.style.textAlign = "center";
        pdfPreview.innerHTML = `
            <i class="fas fa-file-pdf" style="font-size: 48px; color: #dc3545; margin-bottom: 8px;"></i>
            <div style="font-weight: 600; margin-bottom: 4px;">${fileData.name}</div>
            <div style="font-size: 14px; color: #666; margin-bottom: 12px;">${formatFileSize(fileData.size)}</div>
            <button class="btn btn-primary" onclick="window.open('${fileData.data}', '_blank')">
                <i class="fas fa-download"></i> Open PDF
            </button>
        `;
        
        messageContent.appendChild(pdfPreview);
    }
    
    messageDiv.appendChild(messageHeader);
    messageDiv.appendChild(messageContent);
    
    chatLog.appendChild(messageDiv);
    chatLog.scrollTop = chatLog.scrollHeight;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function sendPrivateMessage(targetUser, message) {
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        const messageData = JSON.stringify({
            "message": message,
            "target_user": targetUser,
            "type": "private"
        });
        chatSocket.send(messageData);
        console.log(`Private message sent to ${targetUser}: ${message}`);
        
        // Immediately show the sent message to the sender
        addPrivateMessage("You", targetUser, message);
    }
}

// Reaction picker functionality
const commonReactions = ['👍', '❤️', '😂', '😮', '😢', '😡', '👎', '🎉'];

function showReactionPicker(container, username, message) {
    // Remove existing picker
    const existingPicker = document.querySelector('.reaction-picker');
    if (existingPicker) {
        existingPicker.remove();
    }
    
    // Create picker
    const picker = document.createElement('div');
    picker.className = 'reaction-picker';
    picker.innerHTML = commonReactions.map(emoji => 
        `<span class="reaction-picker-emoji" onclick="addReaction('${container.id}', '${emoji}', '${username}')">${emoji}</span>`
    ).join('');
    
    // Position picker
    const rect = container.getBoundingClientRect();
    picker.style.top = (rect.bottom + 5) + 'px';
    picker.style.left = rect.left + 'px';
    
    document.body.appendChild(picker);
    
    // Show picker
    setTimeout(() => picker.classList.add('visible'), 10);
    
    // Hide on click outside
    setTimeout(() => {
        document.addEventListener('click', function hidePicker(e) {
            if (!picker.contains(e.target) && e.target !== container) {
                picker.remove();
                document.removeEventListener('click', hidePicker);
            }
        });
    }, 100);
}

function addReaction(containerId, emoji, username, messageAuthor) {
    // Remove picker
    const picker = document.querySelector('.reaction-picker');
    if (picker) picker.remove();
    
    // Find the message container
    const container = document.getElementById(containerId);
    if (!container) return;
    
    // Check if reaction already exists
    const existingReaction = container.querySelector(`[data-emoji="${emoji}"]`);
    if (existingReaction) {
        // Increment count
        const countSpan = existingReaction.querySelector('.reaction-count');
        if (countSpan) {
            const currentCount = parseInt(countSpan.textContent) || 1;
            countSpan.textContent = currentCount + 1;
        }
        return;
    }
    
    // Create reaction element
    const reaction = document.createElement('span');
    reaction.className = 'reaction';
    reaction.setAttribute('data-emoji', emoji);
    reaction.innerHTML = `
        <span class="reaction-emoji">${emoji}</span>
        <span class="reaction-count">1</span>
    `;
    
    container.appendChild(reaction);
    
    // Send reaction to server
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        const reactionData = JSON.stringify({
            "type": "reaction",
            "emoji": emoji,
            "username": username,
            "message_author": messageAuthor
        });
        chatSocket.send(reactionData);
    }
}

function addReactionToMessage(emoji, username, messageAuthor) {
    // Find all message containers and add reaction to the correct one
    const allMessages = document.querySelectorAll('.message');
    for (const messageDiv of allMessages) {
        const messageAuthor = messageDiv.querySelector('.message-author');
        if (messageAuthor && messageAuthor.textContent === messageAuthor) {
            const reactionsContainer = messageDiv.querySelector('.message-reactions');
            if (reactionsContainer) {
                addReaction(reactionsContainer.id, emoji, username, messageAuthor);
                return;
            }
        }
    }
}

// WebRTC Call Functions
let localStream = null;
let remoteStream = null;
let peerConnection = null;
let currentCallUser = null;
let isVideoCall = false;

const configuration = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' }
    ]
};

function startVoiceCall(username) {
    // Check if document is ready, if not wait for it
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            startVoiceCall(username);
        });
        return;
    }
    
    // Wait for call modal to be available
    waitForCallModal(() => {
        currentCallUser = username;
        isVideoCall = false;
        initializeCall(false, username);
    }, () => {
        alert('Call interface not ready. Please refresh the page and try again.');
    });
}

function startVideoCall(username) {
    // Check if document is ready, if not wait for it
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            startVideoCall(username);
        });
        return;
    }
    
    // Wait for call modal to be available
    waitForCallModal(() => {
        currentCallUser = username;
        isVideoCall = true;
        initializeCall(true, username);
    }, () => {
        alert('Call interface not ready. Please refresh the page and try again.');
    });
}

function waitForCallModal(callback, fallback, maxAttempts = 10, delay = 200) {
    let attempts = 0;
    
    function checkModal() {
        attempts++;
        console.log(`Checking for call modal (attempt ${attempts}/${maxAttempts})`);
        
        if (checkCallModalElements()) {
            console.log("Call modal found, proceeding with call");
            callback();
        } else if (attempts < maxAttempts) {
            console.log(`Call modal not found, retrying in ${delay}ms...`);
            setTimeout(checkModal, delay);
        } else {
            console.error("Call modal not found after maximum attempts");
            fallback();
        }
    }
    
    checkModal();
}

function checkCallModalElements() {
    console.log("=== Checking Call Modal Elements ===");
    console.log("Current DOM elements found:");
    
    const elements = {
        callModal: document.getElementById('callModal'),
        callTitle: document.getElementById('callTitle'),
        remoteUserName: document.getElementById('remoteUserName'),
        callStatus: document.getElementById('callStatus'),
        videoBtn: document.getElementById('videoBtn')
    };
    
    // Log each element status
    Object.keys(elements).forEach(key => {
        console.log(`${key}:`, !!elements[key], elements[key] ? 'FOUND' : 'MISSING');
        if (elements[key]) {
            console.log(`  ${key} element:`, elements[key]);
        }
    });
    
    // Also check if the entire modal structure exists
    const modalContainer = document.querySelector('.call-modal');
    console.log("Modal container by class:", !!modalContainer);
    
    // Check all elements with call- prefix
    const allCallElements = document.querySelectorAll('[id^="call"], [class*="call"]');
    console.log("All call-related elements:", allCallElements.length);
    allCallElements.forEach((el, i) => {
        console.log(`  ${i}: ${el.tagName}#${el.id}.${el.className}`);
    });
    
    const missingElements = Object.keys(elements).filter(key => !elements[key]);
    
    if (missingElements.length > 0) {
        console.error('Missing call modal elements:', missingElements);
        console.error('Full DOM check failed - elements not found in document');
        return false;
    }
    
    console.log("All call modal elements found successfully!");
    return true;
}

async function initializeCall(video, username) {
    // Check if call modal elements exist
    const callModal = document.getElementById('callModal');
    const callTitle = document.getElementById('callTitle');
    const remoteUserName = document.getElementById('remoteUserName');
    const callStatus = document.getElementById('callStatus');
    const videoBtn = document.getElementById('videoBtn');
    
    if (!callModal || !callTitle || !remoteUserName || !callStatus) {
        console.error('Call modal elements not found:', {
            callModal: !!callModal,
            callTitle: !!callTitle,
            remoteUserName: !!remoteUserName,
            callStatus: !!callStatus,
            videoBtn: !!videoBtn
        });
        alert('Call interface not ready. Please refresh the page and try again.');
        return;
    }
    
    // Update UI
    callTitle.textContent = video ? 'Video Call' : 'Voice Call';
    remoteUserName.textContent = username;
    callStatus.textContent = 'Connecting...';
    callModal.classList.add('active');
    
    // Show/hide video button based on call type
    if (videoBtn) {
        videoBtn.style.display = video ? 'none' : 'block';
    }
    
    try {
        // Get local media stream
        const constraints = video ? 
            { video: true, audio: true } : 
            { video: false, audio: true };
        
        localStream = await navigator.mediaDevices.getUserMedia(constraints);
        
        // Show local video if video call
        if (video) {
            document.getElementById('localVideo').srcObject = localStream;
            document.getElementById('localVideo').style.display = 'block';
            document.getElementById('localVideoPlaceholder').style.display = 'none';
            document.getElementById('callVideoContainer').style.display = 'grid';
        } else {
            document.getElementById('callVideoContainer').style.display = 'none';
        }
        
        // Create peer connection
        createPeerConnection();
        
        // Add local stream to peer connection
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });
        
        // Send call request to other user
        if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
            chatSocket.send(JSON.stringify({
                type: 'call_request',
                target_user: username,
                is_video: video,
                caller: 'You'
            }));
        }
        
    } catch (error) {
        console.error('Error accessing media devices:', error);
        document.getElementById('callStatus').textContent = 'Failed to access camera/microphone';
    }
}

function createPeerConnection() {
    peerConnection = new RTCPeerConnection(configuration);
    
    // Handle ICE candidates
    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
                chatSocket.send(JSON.stringify({
                    type: 'ice_candidate',
                    target_user: currentCallUser,
                    candidate: event.candidate
                }));
            }
        }
    };
    
    // Handle remote stream
    peerConnection.ontrack = (event) => {
        remoteStream = event.streams[0];
        if (isVideoCall) {
            document.getElementById('remoteVideo').srcObject = remoteStream;
            document.getElementById('remoteVideo').style.display = 'block';
            document.getElementById('remoteVideoPlaceholder').style.display = 'none';
        }
        document.getElementById('callStatus').textContent = 'Connected';
    };
}

async function handleCallRequest(data) {
    const acceptCall = confirm(`${data.caller} is calling you (${data.is_video ? 'Video' : 'Voice'} call). Accept?`);
    
    if (acceptCall) {
        currentCallUser = data.caller;
        isVideoCall = data.is_video;
        
        // Check if call modal elements exist
        const callModal = document.getElementById('callModal');
        const callTitle = document.getElementById('callTitle');
        const remoteUserName = document.getElementById('remoteUserName');
        const callStatus = document.getElementById('callStatus');
        
        if (!callModal || !callTitle || !remoteUserName || !callStatus) {
            console.error('Call modal elements not found for incoming call');
            alert('Call interface not ready. Please refresh the page.');
            return;
        }
        
        // Update UI
        callTitle.textContent = data.is_video ? 'Video Call' : 'Voice Call';
        remoteUserName.textContent = data.caller;
        callStatus.textContent = 'Connecting...';
        callModal.classList.add('active');
        
        // Show/hide video elements
        if (data.is_video) {
            document.getElementById('callVideoContainer').style.display = 'grid';
        } else {
            document.getElementById('callVideoContainer').style.display = 'none';
        }
        
        // Get local media stream
        const constraints = data.is_video ? 
            { video: true, audio: true } : 
            { video: false, audio: true };
        
        localStream = await navigator.mediaDevices.getUserMedia(constraints);
        
        if (data.is_video) {
            document.getElementById('localVideo').srcObject = localStream;
            document.getElementById('localVideo').style.display = 'block';
            document.getElementById('localVideoPlaceholder').style.display = 'none';
        }
        
        // Create peer connection and add local stream
        createPeerConnection();
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });
        
        // Send call acceptance
        if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
            chatSocket.send(JSON.stringify({
                type: 'call_accept',
                target_user: data.caller,
                is_video: data.is_video
            }));
        }
    } else {
        // Send call rejection
        if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
            chatSocket.send(JSON.stringify({
                type: 'call_reject',
                target_user: data.caller
            }));
        }
    }
}

async function handleCallAccept(data) {
    document.getElementById('callStatus').textContent = 'Connected';
    
    // Create and send offer
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        chatSocket.send(JSON.stringify({
            type: 'call_offer',
            target_user: currentCallUser,
            offer: offer
        }));
    }
}

async function handleCallOffer(data) {
    await peerConnection.setRemoteDescription(data.offer);
    
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        chatSocket.send(JSON.stringify({
            type: 'call_answer',
            target_user: currentCallUser,
            answer: answer
        }));
    }
}

async function handleCallAnswer(data) {
    await peerConnection.setRemoteDescription(data.answer);
}

async function handleIceCandidate(data) {
    if (peerConnection) {
        await peerConnection.addIceCandidate(data.candidate);
    }
}

function handleCallReject(data) {
    document.getElementById('callStatus').textContent = 'Call rejected';
    setTimeout(() => {
        endCall();
    }, 2000);
}

function handleCallEnd(data) {
    document.getElementById('callStatus').textContent = 'Call ended';
    setTimeout(() => {
        endCall();
    }, 2000);
}

function toggleMute() {
    if (localStream) {
        const audioTrack = localStream.getAudioTracks()[0];
        if (audioTrack) {
            audioTrack.enabled = !audioTrack.enabled;
            const muteBtn = document.getElementById('muteBtn');
            muteBtn.innerHTML = audioTrack.enabled ? 
                '<i class="fas fa-microphone"></i><span>Mute</span>' : 
                '<i class="fas fa-microphone-slash"></i><span>Unmute</span>';
        }
    }
}

function toggleVideo() {
    if (localStream) {
        const videoTrack = localStream.getVideoTracks()[0];
        if (videoTrack) {
            videoTrack.enabled = !videoTrack.enabled;
            const videoBtn = document.getElementById('videoBtn');
            videoBtn.innerHTML = videoTrack.enabled ? 
                '<i class="fas fa-video"></i><span>Video</span>' : 
                '<i class="fas fa-video-slash"></i><span>Video</span>';
        }
    }
}

function endCall() {
    // Stop local stream
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    
    // Close peer connection
    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }
    
    // Send call end signal
    if (currentCallUser && chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        chatSocket.send(JSON.stringify({
            type: 'call_end',
            target_user: currentCallUser
        }));
    }
    
    // Reset UI - check if elements exist first
    const callModal = document.getElementById('callModal');
    const localVideo = document.getElementById('localVideo');
    const remoteVideo = document.getElementById('remoteVideo');
    const localVideoPlaceholder = document.getElementById('localVideoPlaceholder');
    const remoteVideoPlaceholder = document.getElementById('remoteVideoPlaceholder');
    
    if (callModal) callModal.classList.remove('active');
    if (localVideo) localVideo.style.display = 'none';
    if (remoteVideo) remoteVideo.style.display = 'none';
    if (localVideoPlaceholder) localVideoPlaceholder.style.display = 'block';
    if (remoteVideoPlaceholder) remoteVideoPlaceholder.style.display = 'block';
    
    currentCallUser = null;
    isVideoCall = false;
}

function addPrivateMessage(fromUser, toUser, message) {
    if (!chatLog) return;
    
    const messageDiv = document.createElement("div");
    messageDiv.className = "message private-message";
    
    const messageHeader = document.createElement("div");
    messageHeader.className = "message-header";
    
    const messageAuthor = document.createElement("div");
    messageAuthor.className = "message-author";
    
    // Determine if this message is sent by current user or received
    const isOutgoing = fromUser === roomName; // This needs to be adjusted based on actual current user
    messageAuthor.textContent = isOutgoing ? `To ${toUser} (Private)` : `From ${fromUser} (Private)`;
    
    const messageTime = document.createElement("div");
    messageTime.className = "message-time";
    messageTime.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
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

// Event listeners are now handled inside DOMContentLoaded event listener

let chatSocket = null;

function connect() {
    console.log("=== WebSocket Connection Debug ===");
    console.log("roomName variable:", roomName);
    console.log("roomName type:", typeof roomName);
    
    if (!roomName) {
        console.error("Room name not available for connection");
        return;
    }
    
    // Replace spaces with hyphens for a URL-safe room name
    const safeRoomName = roomName.replace(/ /g, '-');
    
    // Always use the ASGI server port for WebSocket connections
    let serverHost = '127.0.0.1:8002';
    console.log("Using ASGI server port 8002 for WebSocket");
    
    const wsUrl = "ws://" + serverHost + "/ws/chat/" + safeRoomName + "/";
    console.log("Original room name:", roomName);
    console.log("Safe room name:", safeRoomName);
    console.log("Window location host:", window.location.host);
    console.log("Server host for WebSocket:", serverHost);
    console.log("Final WebSocket URL:", wsUrl);
    
    try {
        chatSocket = new WebSocket(wsUrl);
        console.log("WebSocket object created:", chatSocket);
        console.log("WebSocket readyState after creation:", chatSocket.readyState);
    } catch (error) {
        console.error("Error creating WebSocket:", error);
        return;
    }

    chatSocket.onopen = function(e) {
        console.log("Successfully connected to the WebSocket.");
        updateConnectionStatus(true);
        addSystemMessage("Connected to chat room! WebSocket is active.");
        // Test message display
        // addChatMessage("Test User", "This is a test message to verify display works!");
        // console.log("Test message added to verify display is working");
        
        // Add a test button for debugging
        // setTimeout(() => {
        //     addSystemMessage("Try typing a message and pressing Enter to test the chat!");
        // }, 2000);
    }

    chatSocket.onclose = function(e) {
        console.log("WebSocket connection closed unexpectedly. Trying to reconnect in 2s...");
        updateConnectionStatus(false);
        addSystemMessage("Connection lost. Attempting to reconnect...");
        
        setTimeout(function() {
            console.log("Reconnecting...");
            connect();
        }, 2000);
    };

    chatSocket.onmessage = function(e) {
        console.log("=== WebSocket Message Received ===");
        console.log("Raw data:", e.data);
        const data = JSON.parse(e.data);
        console.log("Parsed message:", data);
        console.log("Message type:", data.type);

        switch (data.type) {
            case "chat_message":
                console.log("Adding chat message:", data.user, data.message);
                addChatMessage(data.user, data.message);
                // Add sentiment indicator if available
                if (data.sentiment) {
                    addSentimentIndicator(chatLog.lastElementChild, data.sentiment);
                }
                break;
            case "ai_message":
                console.log("Adding AI message:", data.message);
                addAIMessage(data.message);
                break;
            case "system_message":
                console.log("Adding system message:", data.message);
                addSystemMessage(data.message, data.message_type || 'info');
                break;
            case "user_list_update":
                console.log("Updating user list:", data.users);
                // Clear existing users first
                if (onlineUsersSelector) {
                    onlineUsersSelector.innerHTML = '';
                    data.users.forEach(user => {
                        onlineUsersSelectorAdd(user);
                    });
                    // Update online count
                    if (onlineCount) {
                        onlineCount.textContent = data.count;
                    }
                    console.log(`Updated online users: ${data.count} users`);
                }
                break;
            case "private_message":
                console.log("Private message received:", data);
                addPrivateMessage(data.from_user, data.to_user, data.message);
                break;
            case "screen_share_started":
                console.log("Screen share started:", data);
                addSystemMessage(data.message, 'info');
                // Show notification for other users
                if (data.user !== getUsername()) {
                    showScreenShareNotification(data.user, 'started');
                }
                break;
            case "screen_share_stopped":
                console.log("Screen share stopped:", data);
                addSystemMessage(data.message, 'info');
                // Hide notification for other users
                if (data.user !== getUsername()) {
                    hideScreenShareNotification(data.user);
                }
                break;
            case "voice_message":
                console.log("Voice message received:", data);
                addVoiceMessageToChat(data.user, data.audio, data.duration);
                break;
            case "message_edit":
                console.log("Message edit received:", data);
                updateEditedMessage(data.user, data.message, data.original_message, data.message_id);
                break;
            case "message_delete":
                console.log("Message delete received:", data);
                removeDeletedMessage(data.message_id);
                break;
            case "public_file":
                console.log("Public file received:", data);
                addFileMessage(data.user, data.file, "public");
                break;
            case "private_file":
                console.log("Private file received:", data);
                addFileMessage(data.from_user, data.file, "private", data.to_user);
                break;
            case "reaction":
                console.log("Reaction received:", data);
                addReactionToMessage(data.emoji, data.username, data.user);
                break;
            case "call_request":
                console.log("Call request received:", data);
                handleCallRequest(data);
                break;
            case "call_accept":
                console.log("Call accepted:", data);
                handleCallAccept(data);
                break;
            case "call_reject":
                console.log("Call rejected:", data);
                handleCallReject(data);
                break;
            case "call_offer":
                console.log("Call offer received:", data);
                handleCallOffer(data);
                break;
            case "call_answer":
                console.log("Call answer received:", data);
                handleCallAnswer(data);
                break;
            case "ice_candidate":
                console.log("ICE candidate received:", data);
                handleIceCandidate(data);
                break;
            case "call_end":
                console.log("Call ended:", data);
                handleCallEnd(data);
                break;
            case "user_join":
                addSystemMessage(data.user + " joined the room.");
                onlineUsersSelectorAdd(data.user);
                break;
            case "user_leave":
                addSystemMessage(data.user + " left the room.");
                onlineUsersSelectorRemove(data.user);
                break;
                break;
            case "private_message_delivered":
                addChatMessage("PM to " + data.target, data.message, true, true);
                break;
            case "typing":
                showTypingIndicator(data.user, data.is_typing);
                break;
            default:
                console.error("Unknown message type!");
                break;
        }
    };

    chatSocket.onerror = function(err) {
        console.log("WebSocket encountered an error: " + err.message);
        console.log("Closing the socket.");
        updateConnectionStatus(false);
        addSystemMessage("Connection error occurred. Check if server is running with ASGI support.");
        // Don't immediately close - let the reconnection logic handle it
    };
}


// Event listeners moved inside DOMContentLoaded event listener

// Functions to simulate users
function simulateNewUser() {
    const userNames = ["Alice", "Bob", "Charlie", "Diana", "Eve", "Frank", "Grace", "Henry", "Ivy", "Jack"];
    const randomUser = userNames[Math.floor(Math.random() * userNames.length)];
    
    // Add user to the list
    onlineUsersSelectorAdd(randomUser);
    addSystemMessage(randomUser + " joined the room.");
}

function refreshUserList() {
    // Clear current users
    onlineUsersSelector.innerHTML = '';
    
    // Generate new random user list
    const userNames = ["Alice", "Bob", "Charlie", "Diana", "Eve", "Frank", "Grace", "Henry", "Ivy", "Jack"];
    const numUsers = Math.floor(Math.random() * 5) + 2; // 2-6 users
    const selectedUsers = [];
    
    for (let i = 0; i < numUsers; i++) {
        const randomUser = userNames[Math.floor(Math.random() * userNames.length)];
        if (!selectedUsers.includes(randomUser)) {
            selectedUsers.push(randomUser);
            onlineUsersSelectorAdd(randomUser);
        }
    }
    
    addSystemMessage("User list refreshed. " + selectedUsers.length + " users online.");
}

function showTypingIndicator(username, isTyping) {
    if (!isTyping) {
        // Remove typing indicator
        const existingIndicator = document.getElementById('typing-indicator');
        if (existingIndicator) {
            existingIndicator.remove();
        }
        return;
    }
    
    // Show typing indicator
    let indicator = document.getElementById('typing-indicator');
    if (!indicator) {
        indicator = document.createElement('div');
        indicator.id = 'typing-indicator';
        indicator.className = 'typing-indicator';
        indicator.innerHTML = `
            <div class="typing-dots">
                <span></span>
                <span></span>
                <span></span>
            </div>
            <span class="typing-text">${username} is typing...</span>
        `;
        chatLog.appendChild(indicator);
        scrollToBottom();
    }
    
    // Update username if different
    const typingText = indicator.querySelector('.typing-text');
    if (typingText) {
        typingText.textContent = username + ' is typing...';
    }
}

// Screen Sharing Functions
async function toggleScreenShare() {
    const screenShareBtn = document.getElementById('screenShareBtn');
    const screenShareContainer = document.getElementById('screenShareContainer');
    const screenShareVideo = document.getElementById('screenShareVideo');
    const screenShareStatus = document.getElementById('screenShareStatus');
    
    console.log("=== Screen Share Toggle ===");
    console.log("Current state:", isScreenSharing);
    
    if (!isScreenSharing) {
        try {
            // Start screen sharing
            console.log("Starting screen share...");
            
            // Request screen share with audio option
            screenShareStream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    cursor: 'always'
                },
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    sampleRate: 44100
                }
            });
            
            // Display the screen share
            screenShareVideo.srcObject = screenShareStream;
            screenShareContainer.style.display = 'block';
            screenShareBtn.classList.add('active');
            screenShareBtn.title = 'Stop Sharing';
            screenShareStatus.textContent = 'Sharing screen...';
            
            isScreenSharing = true;
            
            // Notify other users
            if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
                chatSocket.send(JSON.stringify({
                    'type': 'screen_share_started',
                    'user': getUsername(),
                    'room': roomName
                }));
            }
            
            // Listen for screen share ending
            screenShareStream.getVideoTracks()[0].addEventListener('ended', () => {
                console.log("Screen share ended by user");
                stopScreenShare();
            });
            
            addSystemMessage('🖥️ Screen sharing started!');
            
        } catch (error) {
            console.error('Error starting screen share:', error);
            addSystemMessage('❌ Failed to start screen sharing: ' + error.message);
            
            if (error.name === 'NotAllowedError') {
                addSystemMessage('💡 Please allow screen sharing permissions in your browser');
            }
        }
    } else {
        // Stop screen sharing
        stopScreenShare();
    }
}

function stopScreenShare() {
    console.log("Stopping screen share...");
    
    const screenShareBtn = document.getElementById('screenShareBtn');
    const screenShareContainer = document.getElementById('screenShareContainer');
    const screenShareVideo = document.getElementById('screenShareVideo');
    const screenShareStatus = document.getElementById('screenShareStatus');
    
    // Stop all tracks
    if (screenShareStream) {
        screenShareStream.getTracks().forEach(track => track.stop());
        screenShareStream = null;
    }
    
    // Clear video
    if (screenShareVideo) {
        screenShareVideo.srcObject = null;
    }
    
    // Update UI
    screenShareContainer.style.display = 'none';
    screenShareBtn.classList.remove('active');
    screenShareBtn.title = 'Share Screen';
    screenShareStatus.textContent = 'Sharing screen...';
    
    isScreenSharing = false;
    
    // Notify other users
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        chatSocket.send(JSON.stringify({
            'type': 'screen_share_stopped',
            'user': getUsername(),
            'room': roomName
        }));
    }
    
    addSystemMessage('🖥️ Screen sharing stopped');
}

function getUsername() {
    // Try to get username from various sources
    const userElement = document.querySelector('.username');
    if (userElement) {
        return userElement.textContent.trim();
    }
    
    // Fallback to session storage or localStorage
    return sessionStorage.getItem('username') || localStorage.getItem('username') || 'Anonymous';
}

function showScreenShareNotification(user, action) {
    // Create a notification element
    const notification = document.createElement('div');
    notification.className = 'screen-share-notification';
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-desktop"></i>
            <span>${user} is sharing their screen</span>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    // Add styles
    notification.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        background: linear-gradient(135deg, var(--secondary-color), #0891b2);
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 0.5rem;
        box-shadow: 0 4px 20px rgba(34, 211, 238, 0.3);
        z-index: 1001;
        display: flex;
        align-items: center;
        gap: 1rem;
        animation: slideInRight 0.3s ease;
        max-width: 300px;
    `;
    
    // Add to page
    document.body.appendChild(notification);
    
    // Auto-remove after 10 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 10000);
}

function hideScreenShareNotification(user) {
    // Find and remove notification for this user
    const notifications = document.querySelectorAll('.screen-share-notification');
    notifications.forEach(notification => {
        if (notification.textContent.includes(user)) {
            notification.remove();
        }
    });
}

// Voice Recording Functions
async function toggleVoiceRecording() {
    console.log("=== Voice Recording Toggle ===");
    console.log("Current state:", isVoiceRecording);
    
    if (!isVoiceRecording) {
        await startVoiceRecording();
    } else {
        stopVoiceRecording();
    }
}

async function startVoiceRecording() {
    try {
        console.log("Starting voice recording...");
        
        // Request microphone access
        voiceRecordingStream = await navigator.mediaDevices.getUserMedia({
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                sampleRate: 44100,
                channelCount: 1
            }
        });
        
        // Create media recorder
        voiceMediaRecorder = new MediaRecorder(voiceRecordingStream, {
            mimeType: 'audio/webm;codecs=opus'
        });
        
        voiceAudioChunks = [];
        
        // Setup audio context for visualization
        voiceAudioContext = new (window.AudioContext || window.webkitAudioContext)();
        voiceAnalyser = voiceAudioContext.createAnalyser();
        const source = voiceAudioContext.createMediaStreamSource(voiceRecordingStream);
        source.connect(voiceAnalyser);
        voiceAnalyser.fftSize = 2048;
        
        voiceMediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                voiceAudioChunks.push(event.data);
            }
        };
        
        voiceMediaRecorder.onstop = () => {
            console.log("Voice recording stopped");
            processVoiceRecording();
        };
        
        // Start recording
        voiceMediaRecorder.start(100); // Collect data every 100ms
        voiceRecordingStartTime = Date.now();
        isVoiceRecording = true;
        voiceRecordingPaused = false;
        
        // Update UI
        updateVoiceRecordingUI();
        startVoiceVisualization();
        startVoiceTimer();
        
        addSystemMessage('🎤 Voice recording started...');
        
    } catch (error) {
        console.error('Error starting voice recording:', error);
        addSystemMessage('❌ Failed to start voice recording: ' + error.message);
        
        if (error.name === 'NotAllowedError') {
            addSystemMessage('💡 Please allow microphone access in your browser');
        }
    }
}

function stopVoiceRecording() {
    console.log("Stopping voice recording...");
    
    if (voiceMediaRecorder && voiceMediaRecorder.state !== 'inactive') {
        voiceMediaRecorder.stop();
    }
    
    if (voiceRecordingStream) {
        voiceRecordingStream.getTracks().forEach(track => track.stop());
        voiceRecordingStream = null;
    }
    
    if (voiceAudioContext) {
        voiceAudioContext.close();
        voiceAudioContext = null;
    }
    
    isVoiceRecording = false;
    voiceRecordingPaused = false;
    
    // Cleanup
    stopVoiceVisualization();
    stopVoiceTimer();
    updateVoiceRecordingUI();
    
    addSystemMessage('🎤 Voice recording stopped');
}

function pauseVoiceRecording() {
    if (!isVoiceRecording || !voiceMediaRecorder) return;
    
    if (voiceRecordingPaused) {
        // Resume recording
        voiceMediaRecorder.resume();
        voiceRecordingPaused = false;
        startVoiceTimer();
        startVoiceVisualization();
        document.getElementById('voicePauseBtn').innerHTML = '<i class="fas fa-pause"></i> Pause';
    } else {
        // Pause recording
        voiceMediaRecorder.pause();
        voiceRecordingPaused = true;
        stopVoiceTimer();
        stopVoiceVisualization();
        document.getElementById('voicePauseBtn').innerHTML = '<i class="fas fa-play"></i> Resume';
    }
}

function cancelVoiceRecording() {
    stopVoiceRecording();
    voiceAudioChunks = [];
    
    // Hide voice message container
    const container = document.getElementById('voiceMessageContainer');
    if (container) {
        container.style.display = 'none';
    }
    
    addSystemMessage('🎤 Voice recording cancelled');
}

async function sendVoiceMessage() {
    if (voiceAudioChunks.length === 0) {
        addSystemMessage('⚠️ No voice recording to send');
        return;
    }
    
    try {
        // Create audio blob
        const audioBlob = new Blob(voiceAudioChunks, { type: 'audio/webm;codecs=opus' });
        
        // Convert to base64 for sending
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64Audio = reader.result;
            
            // Send voice message via WebSocket
            if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
                chatSocket.send(JSON.stringify({
                    'type': 'voice_message',
                    'audio': base64Audio,
                    'duration': Math.floor((Date.now() - voiceRecordingStartTime) / 1000),
                    'user': getUsername()
                }));
            }
            
            // Add voice message to chat
            addVoiceMessageToChat(getUsername(), base64Audio, Math.floor((Date.now() - voiceRecordingStartTime) / 1000));
        };
        reader.readAsDataURL(audioBlob);
        
        // Clean up
        cancelVoiceRecording();
        
    } catch (error) {
        console.error('Error sending voice message:', error);
        addSystemMessage('❌ Failed to send voice message: ' + error.message);
    }
}

function updateVoiceRecordingUI() {
    const voiceRecordBtn = document.getElementById('voiceRecordBtn');
    const voiceContainer = document.getElementById('voiceMessageContainer');
    const voicePauseBtn = document.getElementById('voicePauseBtn');
    const voiceSendBtn = document.getElementById('voiceSendBtn');
    
    if (isVoiceRecording) {
        voiceRecordBtn.classList.add('recording');
        voiceRecordBtn.innerHTML = '<i class="fas fa-stop"></i>';
        voiceRecordBtn.title = 'Stop Recording';
        voiceContainer.style.display = 'block';
        voicePauseBtn.style.display = 'inline-flex';
        voiceSendBtn.style.display = 'none';
    } else {
        voiceRecordBtn.classList.remove('recording');
        voiceRecordBtn.innerHTML = '<i class="fas fa-microphone"></i>';
        voiceRecordBtn.title = 'Record Voice Message';
        voiceContainer.style.display = 'none';
        voicePauseBtn.style.display = 'none';
        voiceSendBtn.style.display = 'none';
    }
}

function startVoiceTimer() {
    const timerElement = document.getElementById('voiceTimer');
    if (!timerElement) return;
    
    voiceRecordingTimer = setInterval(() => {
        if (voiceRecordingStartTime && !voiceRecordingPaused) {
            const elapsed = Math.floor((Date.now() - voiceRecordingStartTime) / 1000);
            const minutes = Math.floor(elapsed / 60);
            const seconds = elapsed % 60;
            timerElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
    }, 100);
}

function stopVoiceTimer() {
    if (voiceRecordingTimer) {
        clearInterval(voiceRecordingTimer);
        voiceRecordingTimer = null;
    }
}

function startVoiceVisualization() {
    const canvas = document.getElementById('waveformCanvas');
    if (!canvas || !voiceAnalyser) return;
    
    const ctx = canvas.getContext('2d');
    const bufferLength = voiceAnalyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    function draw() {
        if (!isVoiceRecording || voiceRecordingPaused) return;
        
        voiceAnimationId = requestAnimationFrame(draw);
        
        voiceAnalyser.getByteTimeDomainData(dataArray);
        
        ctx.fillStyle = 'rgba(99, 102, 241, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#6366f1';
        ctx.beginPath();
        
        const sliceWidth = canvas.width / bufferLength;
        let x = 0;
        
        for (let i = 0; i < bufferLength; i++) {
            const v = dataArray[i] / 128.0;
            const y = v * canvas.height / 2;
            
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
            
            x += sliceWidth;
        }
        
        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();
    }
    
    draw();
}

function stopVoiceVisualization() {
    if (voiceAnimationId) {
        cancelAnimationFrame(voiceAnimationId);
        voiceAnimationId = null;
    }
    
    const canvas = document.getElementById('waveformCanvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

function addVoiceMessageToChat(username, audioBase64, duration) {
    const chatLog = document.querySelector('#chatLog');
    const messageElement = document.createElement('div');
    messageElement.classList.add('message', username === 'You' ? 'you' : 'other');
    
    const minutes = Math.floor(duration / 60);
    const seconds = duration % 60;
    const durationText = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    messageElement.innerHTML = `
        <div class="message-header">
            <i class="fas fa-microphone"></i>
            <span class="message-author">${username}</span>
            <span class="message-time">${new Date().toLocaleTimeString()}</span>
        </div>
        <div class="voice-message-player">
            <button class="voice-player-btn" onclick="playVoiceMessage(this, '${audioBase64}')">
                <i class="fas fa-play"></i>
            </button>
            <div class="voice-duration">${durationText}</div>
        </div>
    `;
    
    chatLog.appendChild(messageElement);
    chatLog.scrollTop = chatLog.scrollHeight;
}

function playVoiceMessage(button, audioBase64) {
    const isPlaying = button.classList.contains('playing');
    
    // Stop all other playing audio
    document.querySelectorAll('.voice-player-btn.playing').forEach(btn => {
        btn.classList.remove('playing');
        btn.innerHTML = '<i class="fas fa-play"></i>';
    });
    
    if (!isPlaying) {
        // Create and play audio
        const audio = new Audio('data:audio/webm;base64,' + audioBase64);
        audio.play();
        
        button.classList.add('playing');
        button.innerHTML = '<i class="fas fa-stop"></i>';
        
        audio.onended = () => {
            button.classList.remove('playing');
            button.innerHTML = '<i class="fas fa-play"></i>';
        };
    } else {
        // Stop audio
        const allAudio = document.querySelectorAll('audio');
        allAudio.forEach(audio => audio.pause());
    }
}

// Message Editing Functions
function editMessage(messageDiv, originalMessage) {
    console.log("=== Edit Message ===");
    console.log("Original message:", originalMessage);
    
    // Check if within 5-minute window
    const messageTimestamp = messageDiv.querySelector('.message-timestamp');
    const messageTime = messageTimestamp ? parseInt(messageTimestamp.dataset.timestamp) : Date.now();
    const timeDiff = Date.now() - messageTime;
    const fiveMinutes = 5 * 60 * 1000; // 5 minutes in milliseconds
    
    if (timeDiff > fiveMinutes) {
        addSystemMessage('⏰ Cannot edit: Message is older than 5 minutes');
        return;
    }
    
    // Enter edit mode
    messageDiv.classList.add('edit-mode');
    
    const messageContent = messageDiv.querySelector('.message-content');
    if (messageContent) {
        // Make content editable
        messageContent.contentEditable = true;
        messageContent.focus();
        
        // Select all text
        const textRange = document.createRange();
        textRange.selectNodeContents(messageContent);
        const textSelection = window.getSelection();
        textSelection.removeAllRanges();
        textSelection.addRange(textRange);
        
        // Add save button
        const saveBtn = document.createElement('button');
        saveBtn.className = 'message-action-btn save-btn';
        saveBtn.innerHTML = '<i class="fas fa-check"></i> Save';
        saveBtn.onclick = () => saveEditedMessage(messageDiv, originalMessage);
        
        // Add cancel button
        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'message-action-btn cancel-btn';
        cancelBtn.innerHTML = '<i class="fas fa-times"></i> Cancel';
        cancelBtn.onclick = () => cancelEditMessage(messageDiv, originalMessage);
        
        // Replace edit/delete buttons with save/cancel
        const messageActions = messageDiv.querySelector('.message-actions');
        if (messageActions) {
            messageActions.innerHTML = '';
            messageActions.appendChild(saveBtn);
            messageActions.appendChild(cancelBtn);
        }
        
        // Add edit indicator
        const editIndicator = document.createElement('span');
        editIndicator.className = 'edited-indicator';
        editIndicator.textContent = '(editing...)';
        messageContent.appendChild(editIndicator);
        
        // Focus and select text
        messageContent.focus();
        const range = document.createRange();
        range.selectNodeContents(messageContent);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    }
}

function saveEditedMessage(messageDiv, originalMessage) {
    console.log("=== Save Edited Message ===");
    
    const messageContent = messageDiv.querySelector('.message-content');
    const editedText = messageContent.textContent.trim();
    
    if (editedText === originalMessage) {
        addSystemMessage('ℹ️ No changes made to message');
        cancelEditMessage(messageDiv, originalMessage);
        return;
    }
    
    // Remove edit mode
    messageDiv.classList.remove('edit-mode');
    
    // Update message content
    messageContent.textContent = editedText;
    messageContent.contentEditable = false;
    
    // Restore original buttons
    const messageActions = messageDiv.querySelector('.message-actions');
    if (messageActions) {
        messageActions.innerHTML = '';
        
        // Recreate edit/delete buttons
        const editBtn = document.createElement('button');
        editBtn.className = 'message-action-btn edit-btn';
        editBtn.innerHTML = '<i class="fas fa-edit"></i>';
        editBtn.title = 'Edit message';
        editBtn.onclick = () => editMessage(messageDiv, editedText);
        
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'message-action-btn delete-btn';
        deleteBtn.innerHTML = '<i class="fas fa-trash"></i>';
        deleteBtn.title = 'Delete message';
        deleteBtn.onclick = () => deleteMessage(messageDiv);
        
        messageActions.appendChild(editBtn);
        messageActions.appendChild(deleteBtn);
    }
    
    // Send edited message via WebSocket
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        chatSocket.send(JSON.stringify({
            'type': 'message_edit',
            'message': editedText,
            'original_message': originalMessage,
            'message_id': getMessageId(messageDiv)
        }));
    }
    
    addSystemMessage('✏️ Message edited successfully');
}

function cancelEditMessage(messageDiv, originalMessage) {
    console.log("=== Cancel Edit Message ===");
    
    // Remove edit mode
    messageDiv.classList.remove('edit-mode');
    
    // Restore original content
    const messageContent = messageDiv.querySelector('.message-content');
    if (messageContent) {
        messageContent.textContent = originalMessage;
        messageContent.contentEditable = false;
        
        // Remove edit indicator
        const editIndicator = messageDiv.querySelector('.edited-indicator');
        if (editIndicator) {
            editIndicator.remove();
        }
    }
    
    // Restore original buttons
    const messageActions = messageDiv.querySelector('.message-actions');
    if (messageActions) {
        messageActions.innerHTML = '';
        
        const editBtn = document.createElement('button');
        editBtn.className = 'message-action-btn edit-btn';
        editBtn.innerHTML = '<i class="fas fa-edit"></i>';
        editBtn.title = 'Edit message';
        editBtn.onclick = () => editMessage(messageDiv, originalMessage);
        
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'message-action-btn delete-btn';
        deleteBtn.innerHTML = '<i class="fas fa-trash"></i>';
        deleteBtn.title = 'Delete message';
        deleteBtn.onclick = () => deleteMessage(messageDiv);
        
        messageActions.appendChild(editBtn);
        messageActions.appendChild(deleteBtn);
    }
}

function deleteMessage(messageDiv) {
    console.log("=== Delete Message ===");
    
    // Add confirmation dialog
    const confirmation = document.createElement('div');
    confirmation.className = 'delete-confirmation';
    confirmation.innerHTML = `
        <p>Are you sure you want to delete this message?</p>
        <div class="delete-confirmation-buttons">
            <button class="confirm" onclick="confirmDelete(this)">Delete</button>
            <button class="cancel" onclick="cancelDelete(this)">Cancel</button>
        </div>
    `;
    
    // Replace message content with confirmation
    const messageContent = messageDiv.querySelector('.message-content');
    const originalContent = messageContent.textContent;
    messageContent.innerHTML = '';
    messageContent.appendChild(confirmation);
    
    // Hide action buttons
    const messageActions = messageDiv.querySelector('.message-actions');
    if (messageActions) {
        messageActions.style.display = 'none';
    }
}

function confirmDelete(confirmationBtn) {
    const messageDiv = confirmationBtn.closest('.message');
    const messageId = getMessageId(messageDiv);
    
    // Remove message from DOM
    messageDiv.remove();
    
    // Send delete via WebSocket
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        chatSocket.send(JSON.stringify({
            'type': 'message_delete',
            'message_id': messageId
        }));
    }
    
    addSystemMessage('🗑️ Message deleted');
}

function cancelDelete(cancelBtn) {
    const messageDiv = cancelBtn.closest('.message');
    const messageContent = messageDiv.querySelector('.message-content');
    const originalContent = messageDiv.dataset.originalContent || 'Original message content';
    
    // Restore original content
    messageContent.textContent = originalContent;
    
    // Show action buttons
    const messageActions = messageDiv.querySelector('.message-actions');
    if (messageActions) {
        messageActions.style.display = 'flex';
    }
}

function getMessageId(messageDiv) {
    const messageIdElement = messageDiv.querySelector('.message-id');
    return messageIdElement ? messageIdElement.textContent : null;
}

function updateEditedMessage(user, editedMessage, originalMessage, messageId) {
    // Find the message element by ID
    const allMessages = document.querySelectorAll('.message');
    let targetMessage = null;
    
    allMessages.forEach(message => {
        const idElement = message.querySelector('.message-id');
        if (idElement && idElement.textContent === messageId) {
            targetMessage = message;
            // Update content
            const messageContent = message.querySelector('.message-content');
            if (messageContent) {
                messageContent.textContent = editedMessage;
                
                // Add edited indicator
                const editIndicator = document.createElement('span');
                editIndicator.className = 'edited-indicator';
                editIndicator.textContent = '(edited)';
                editIndicator.style.marginLeft = '0.5rem';
                
                // Remove existing edit indicator
                const existingIndicator = message.querySelector('.edited-indicator');
                if (existingIndicator) {
                    existingIndicator.remove();
                }
                
                messageContent.appendChild(editIndicator);
            }
        }
    });
    
    if (targetMessage) {
        addSystemMessage(`✏️ ${user} edited their message`);
    }
}

function removeDeletedMessage(messageId) {
    // Find and remove the message by ID
    const allMessages = document.querySelectorAll('.message');
    
    allMessages.forEach(message => {
        const idElement = message.querySelector('.message-id');
        if (idElement && idElement.textContent === messageId) {
            message.remove();
            addSystemMessage(`🗑️ Message deleted`);
            return;
        }
    });
}

// Theme Toggle Functions
function initializeTheme() {
    console.log("=== Initializing Theme ===");
    
    // Check for saved theme preference
    const savedTheme = localStorage.getItem('theme');
    
    // Check for system preference
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    // Determine which theme to use
    let theme = 'dark'; // default
    if (savedTheme) {
        theme = savedTheme;
    } else if (systemPrefersDark) {
        theme = 'dark';
    } else {
        theme = 'light';
    }
    
    // Apply the theme
    applyTheme(theme);
    
    // Listen for system theme changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        if (!localStorage.getItem('theme')) {
            // Only apply system preference if user hasn't manually set a preference
            const newTheme = e.matches ? 'dark' : 'light';
            applyTheme(newTheme);
        }
    });
}

function toggleTheme() {
    console.log("=== Toggle Theme ===");
    
    const currentTheme = document.documentElement.classList.contains('light-theme') ? 'light' : 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    console.log(`Current theme: ${currentTheme}, New theme: ${newTheme}`);
    
    applyTheme(newTheme);
    
    // Save user preference
    localStorage.setItem('theme', newTheme);
    
    // Show notification
    addSystemMessage(`🌓 Switched to ${newTheme} theme`);
}

function applyTheme(theme) {
    console.log(`Applying ${theme} theme`);
    
    const root = document.documentElement;
    const themeIcon = document.getElementById('themeIcon');
    
    console.log("Root element:", root);
    console.log("Theme icon found:", !!themeIcon);
    
    if (theme === 'light') {
        root.classList.add('light-theme');
        console.log("Added light-theme class");
        if (themeIcon) {
            themeIcon.className = 'fas fa-sun';
            console.log("Changed icon to sun");
        }
    } else {
        root.classList.remove('light-theme');
        console.log("Removed light-theme class");
        if (themeIcon) {
            themeIcon.className = 'fas fa-moon';
            console.log("Changed icon to moon");
        }
    }
    
    // Update theme toggle button title
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    if (themeToggleBtn) {
        themeToggleBtn.title = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
        console.log("Updated button title");
    }
    
    console.log(`${theme} theme applied successfully`);
    console.log("Current classes:", root.className);
}

