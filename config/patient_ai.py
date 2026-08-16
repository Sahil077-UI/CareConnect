from google import genai
import os
from dotenv import load_dotenv
import random

load_dotenv()

class PatientHealthAssistant:
    def __init__(self):
        """Initialize Gemini AI for patient health assistant"""
        print("⚙️ Initializing Gemini Patient Health Assistant...")
        
        self.api_key = os.getenv('GEMINI_API_KEY')
        
        if not self.api_key:
            print("⚠️  WARNING: GEMINI_API_KEY not found in .env file")
            print("Please add your Gemini API key to .env")
            self.client = None
        else:
            # Initialize the new Gemini client
            self.client = genai.Client(api_key=self.api_key)
            print("✅ Gemini Patient Health Assistant initialized!")
            print("   Free Tier: 60 requests per minute")
    
    def get_health_response(self, user_message, patient_context=""):
        """Get AI response for patient health queries"""
        if not self.client:
            return self._fallback_response()
        
        try:
            # Create a prompt with context
            prompt = f"""You are a helpful and empathetic health assistant for a hospital patient.

Patient Context: {patient_context}

Patient Question: {user_message}

Provide a helpful, accurate, and compassionate response. Follow these guidelines:
1. Be clear and use simple language
2. Be empathetic and supportive
3. Provide factual health information
4. Include a disclaimer to consult their doctor for medical advice
5. Keep responses concise but informative

Remember: You are not a replacement for professional medical advice.
"""
            
            # Get response from Gemini using new SDK
            response = self.client.models.generate_content(
                model='gemini-2.5-flash-lite',  # Updated model name
                contents=prompt
            )
            
            return {
                'success': True,
                'response': response.text,
                'source': 'Gemini AI'
            }
            
        except Exception as e:
            print(f"❌ Gemini API error: {str(e)}")
            return self._fallback_response()
    
    def _fallback_response(self):
        """Fallback responses if API fails"""
        return {
            'success': True,
            'response': "I'm here to help! However, I'm currently experiencing technical difficulties. Please try again in a moment, or contact our support team for immediate assistance.",
            'source': 'Fallback'
        }
    
    def get_daily_health_tip(self):
        """Generate a daily health tip"""
        if not self.client:
            # Return random tip from existing list
            tips = [
                "Drink at least 8 glasses of water daily to stay hydrated.",
                "Get 7-8 hours of quality sleep every night.",
                "Take a 5-minute break every hour if you sit for long periods.",
                "Practice deep breathing for 5 minutes daily to reduce stress.",
                "Include colorful fruits and vegetables in every meal.",
                "Walk for at least 30 minutes daily for cardiovascular health."
            ]
            return random.choice(tips)
        
        try:
            prompt = "Give me one short, practical health tip for today. Keep it to one sentence."
            response = self.client.models.generate_content(
                model='gemini-2.5-flash-lite',
                contents=prompt
            )
            return response.text
        except:
            return "Stay hydrated and take care of your health today!"