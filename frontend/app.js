/**
 * Astra - AI Chat Agent Frontend
 * Handles user interactions with voice and text input
 */

// Configuration
const API_URL = 'http://localhost:8000/chat';
const AGENT_NAME = 'Astra';

// DOM Elements
const chatMessages = document.getElementById('chat-messages');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const micBtn = document.getElementById('mic-btn');
const speakBtn = document.getElementById('speak-btn');
const speakStatus = document.getElementById('speak-status');
const listeningIndicator = document.getElementById('listening-indicator');
const loadingIndicator = document.getElementById('loading-indicator');
const errorMessage = document.getElementById('error-message');
const welcomeTime = document.getElementById('welcome-time');

// Voice settings
let voiceEnabled = true;
let recognition = null;
let synthesis = window.speechSynthesis;

// Set welcome message time
if (welcomeTime) {
    welcomeTime.textContent = formatTime(new Date());
}

/**
 * Format a date to a readable time string
 * @param {Date} date - The date to format
 * @returns {string} - Formatted time (e.g., "2:30 PM")
 */
function formatTime(date) {
    return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
}

/**
 * Add a message to the chat display
 * @param {string} text - The message text
 * @param {string} sender - 'user' or 'ai'
 */
function addMessage(text, sender) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}-message`;
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.textContent = text;
    
    const timeDiv = document.createElement('div');
    timeDiv.className = 'message-time';
    timeDiv.textContent = formatTime(new Date());
    
    messageDiv.appendChild(contentDiv);
    messageDiv.appendChild(timeDiv);
    
    chatMessages.appendChild(messageDiv);
    
    // Scroll to bottom
    scrollToBottom();
}

/**
 * Scroll the chat messages to the bottom
 */
function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

/**
 * Show loading indicator
 */
function showLoading() {
    loadingIndicator.classList.remove('hidden');
    errorMessage.classList.add('hidden');
}

/**
 * Hide loading indicator
 */
function hideLoading() {
    loadingIndicator.classList.add('hidden');
}

/**
 * Show error message
 * @param {string} message - The error message to display
 */
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
    hideLoading();
}

/**
 * Clear error message
 */
function clearError() {
    errorMessage.classList.add('hidden');
}

/**
 * Disable input while waiting for response
 */
function disableInput() {
    userInput.disabled = true;
    sendBtn.disabled = true;
}

/**
 * Enable input after response received
 */
function enableInput() {
    userInput.disabled = false;
    sendBtn.disabled = false;
    userInput.focus();
}

/**
 * Send message to backend API
 * @param {string} message - The user's message
 */
async function sendMessage(message) {
    try {
        showLoading();
        disableInput();
        clearError();
        
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ message: message })
        });
        
        // Check if response is OK
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        // Parse JSON response
        const data = await response.json();
        
        // Add AI response to chat
        if (data.response) {
            addMessage(data.response, 'ai');
            // Speak the response if voice is enabled
            if (voiceEnabled) {
                speakText(data.response);
            }
        } else {
            showError('Received empty response from Astra.');
        }
        
    } catch (error) {
        console.error('Error:', error);
        
        // Handle different types of errors
        if (error.message.includes('Failed to fetch')) {
            showError('Cannot connect to backend. Please make sure the server is running on http://localhost:8000');
        } else {
            showError('An error occurred: ' + error.message);
        }
    } finally {
        hideLoading();
        enableInput();
    }
}

/**
 * Handle send button click
 */
function handleSend() {
    const message = userInput.value.trim();
    
    // Don't send empty messages
    if (!message) {
        return;
    }
    
    // Add user message to chat
    addMessage(message, 'user');
    
    // Clear input
    userInput.value = '';
    
    // Send to backend
    sendMessage(message);
}

// Event Listeners

// Send button click
sendBtn.addEventListener('click', handleSend);

// Enter key press in input field
userInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        handleSend();
    }
});

// Focus input on page load
window.addEventListener('load', () => {
    userInput.focus();
});

// Check backend health on page load
async function checkBackendHealth() {
    try {
        const response = await fetch('http://localhost:8000/health', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            console.log('Backend status:', data);
            
            if (!data.api_configured) {
                showError('Warning: Hugging Face API key not configured. Please set the HUGGINGFACE_API_KEY environment variable.');
            }
        }
    } catch (error) {
        console.error('Backend health check failed:', error);
        showError('Warning: Cannot connect to backend. Please make sure the server is running.');
    }
}

// Run health check when page loads
checkBackendHealth();

// ==================== VOICE FEATURES ====================

/**
 * Initialize speech recognition (Web Speech API)
 */
function initSpeechRecognition() {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        recognition = new SpeechRecognition();
        
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';
        
        recognition.onstart = function() {
            micBtn.classList.add('recording');
            listeningIndicator.classList.remove('hidden');
            userInput.placeholder = 'Listening...';
        };
        
        recognition.onresult = function(event) {
            const transcript = event.results[0][0].transcript;
            userInput.value = transcript;
            // Automatically send after speech recognition
            setTimeout(() => handleSend(), 500);
        };
        
        recognition.onerror = function(event) {
            console.error('Speech recognition error:', event.error);
            showError('Voice recognition error: ' + event.error);
            stopRecording();
        };
        
        recognition.onend = function() {
            stopRecording();
        };
    } else {
        micBtn.style.display = 'none';
        console.log('Speech recognition not supported in this browser');
    }
}

/**
 * Stop recording state
 */
function stopRecording() {
    micBtn.classList.remove('recording');
    listeningIndicator.classList.add('hidden');
    userInput.placeholder = 'Type your message or click the mic to speak...';
}

/**
 * Toggle microphone recording
 */
function toggleMic() {
    if (!recognition) {
        showError('Voice recognition is not supported in your browser');
        return;
    }
    
    if (micBtn.classList.contains('recording')) {
        recognition.stop();
    } else {
        try {
            recognition.start();
        } catch (e) {
            console.error('Error starting recognition:', e);
            showError('Could not start voice recognition');
        }
    }
}

/**
 * Speak text using text-to-speech
 * @param {string} text - The text to speak
 */
function speakText(text) {
    if (!synthesis) return;
    
    // Cancel any ongoing speech
    synthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.volume = 1;
    
    // Try to find a good English voice
    const voices = synthesis.getVoices();
    const preferredVoice = voices.find(voice => 
        voice.name.includes('Female') || 
        voice.name.includes('Samantha') ||
        voice.name.includes('Google US English')
    );
    if (preferredVoice) {
        utterance.voice = preferredVoice;
    }
    
    synthesis.speak(utterance);
}

/**
 * Toggle voice output on/off
 */
function toggleVoice() {
    voiceEnabled = !voiceEnabled;
    speakStatus.textContent = voiceEnabled ? 'Voice: On' : 'Voice: Off';
    speakBtn.classList.toggle('muted', !voiceEnabled);
    
    if (!voiceEnabled) {
        synthesis.cancel();
    }
}

// Load voices when available
if (synthesis) {
    synthesis.onvoiceschanged = function() {
        synthesis.getVoices();
    };
}

// Voice event listeners
micBtn.addEventListener('click', toggleMic);
speakBtn.addEventListener('click', toggleVoice);

// Initialize speech recognition
initSpeechRecognition();
