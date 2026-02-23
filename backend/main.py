"""
AI Chat Agent Backend
FastAPI application that forwards chat requests to Hugging Face Inference API
"""

import os
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from groq import Groq

# Load environment variables from .env file
# Get the directory where this script is located
BASE_DIR = Path(__file__).parent.resolve()
# Load .env from the same directory as this script
env_path = BASE_DIR / ".env"
print(f"Loading .env from: {env_path}")
load_dotenv(dotenv_path=env_path, override=True)

# Initialize FastAPI app
app = FastAPI(title="AI Chat Agent API")

# Enable CORS for frontend communication
# This allows the frontend running on a different port to make requests to this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development
    allow_credentials=True,
    allow_methods=["*"],  # Allow all HTTP methods
    allow_headers=["*"],  # Allow all headers
)

# API configuration
# Get API key from environment variable
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
print(f"GROQ_API_KEY loaded: {'Yes' if GROQ_API_KEY else 'No'}")

# AI Agent Configuration
AGENT_NAME = "Astra"

# AI Model - Using Llama 3.1 on Groq (free tier available)
MODEL_ID = "llama-3.1-8b-instant"

# Initialize Groq Client
groq_client = None
if GROQ_API_KEY:
    groq_client = Groq(api_key=GROQ_API_KEY)


# Request model for /chat endpoint
class ChatRequest(BaseModel):
    """Model for chat request body"""
    message: str


# Response model for /chat endpoint
class ChatResponse(BaseModel):
    """Model for chat response"""
    response: str


def query_ai(prompt: str) -> str:
    """
    Send a prompt to Groq API and return the generated response.
    
    Args:
        prompt: The user's message/prompt
        
    Returns:
        The AI-generated response text
    """
    try:
        # Use Groq API
        chat_completion = groq_client.chat.completions.create(
            messages=[
                {
                    "role": "system",
                    "content": f"You are {AGENT_NAME}, a helpful and friendly AI assistant. Respond in a warm, conversational manner."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            model=MODEL_ID,
            max_tokens=500,
            temperature=0.7
        )
        
        return chat_completion.choices[0].message.content
            
    except Exception as e:
        print(f"Error: {str(e)}")
        error_msg = str(e)
        if "401" in error_msg:
            return "Error 401: Invalid API key. Please get a free Groq API key from console.groq.com"
        elif "429" in error_msg:
            return "Error 429: Rate limit exceeded. Please wait a moment and try again."
        else:
            return f"An error occurred: {error_msg}. Please try again."


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Chat endpoint that receives user messages and returns AI responses.
    
    Args:
        request: ChatRequest containing the user's message
        
    Returns:
        ChatResponse containing the AI's response
    """
    # Check if client is configured
    if not groq_client:
        return ChatResponse(
            response="Error: API key not configured. Please set the GROQ_API_KEY environment variable. Get your free key from console.groq.com"
        )
    
    # Get user message from request
    user_message = request.message
    
    # Query the AI model
    ai_response = query_ai(user_message)
    
    # Return the response
    return ChatResponse(response=ai_response)


@app.get("/")
async def root():
    """Root endpoint for health check"""
    return {
        "message": "AI Chat Agent API is running",
        "docs": "/docs",
        "endpoints": {
            "chat": "POST /chat"
        }
    }


@app.get("/health")
async def health():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "model": MODEL_ID,
        "api_configured": bool(HUGGINGFACE_API_KEY),
        "api_key_preview": HUGGINGFACE_API_KEY[:10] + "..." if HUGGINGFACE_API_KEY else None
    }


# Run the server with: uvicorn main:app --reload
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
