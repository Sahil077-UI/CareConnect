import os
from google import genai
from dotenv import load_dotenv
import json
import re

load_dotenv()

class SymptomChecker:
    def __init__(self):
        """Initialize Gemini for symptom checking"""
        print("⚙️ Initializing Symptom Checker with Gemini...")
        
        self.api_key = os.getenv('GEMINI_API_KEY')
        
        if not self.api_key:
            print("⚠️  WARNING: GEMINI_API_KEY not found in .env file")
            self.client = None
        else:
            self.client = genai.Client(api_key=self.api_key)
            print("✅ Symptom Checker initialized with Gemini 2.5 Flash-Lite!")
            print("   Free Tier: 1,000+ requests per day")
    
    def analyze_symptoms(self, symptoms_text, age=None, gender=None, 
                         duration=None, severity=None, additional_info=None):
        """
        Analyze symptoms and return structured medical guidance
        
        Args:
            symptoms_text (str): Description of symptoms
            age (int, optional): Patient age
            gender (str, optional): Patient gender
            duration (str, optional): How long symptoms have persisted
            severity (str, optional): Severity level (mild/moderate/severe)
            additional_info (str, optional): Any other relevant information
        
        Returns:
            dict: Structured analysis with conditions, risk level, and recommendations
        """
        if not self.client:
            return self._fallback_response(symptoms_text)
        
        try:
            # Build patient context
            context_parts = []
            if age:
                context_parts.append(f"Age: {age}")
            if gender:
                context_parts.append(f"Gender: {gender}")
            if duration:
                context_parts.append(f"Duration: {duration}")
            if severity:
                context_parts.append(f"Severity: {severity}")
            
            context = ", ".join(context_parts) if context_parts else "No additional context provided"
            
            if additional_info:
                context += f"\nAdditional information: {additional_info}"
            
            # Create prompt for symptom analysis
            prompt = f"""
You are a medical AI assistant performing a PRELIMINARY symptom assessment. This is NOT a diagnosis.

Patient Information:
{context}

Symptoms Reported:
"{symptoms_text}"

Based on these symptoms, provide a structured analysis in the following JSON format ONLY. Do not include any other text:

{{
    "disclaimer": "This is for educational purposes only and NOT a medical diagnosis. Always consult a healthcare professional.",
    "urgency_level": "one of [self-care, consult-doctor, urgent-care, emergency]",
    "possible_conditions": [
        {{
            "condition": "condition name",
            "description": "brief description (1-2 sentences)",
            "common_symptoms": ["symptom1", "symptom2"],
            "risk_level": "low/medium/high"
        }}
    ],
    "recommendations": {{
        "immediate_actions": ["action1", "action2"],
        "when_to_see_doctor": ["scenario1", "scenario2"],
        "home_care_tips": ["tip1", "tip2"],
        "questions_for_doctor": ["question1", "question2"]
    }},
    "red_flags": ["warning sign1", "warning sign2"],
    "suggested_specialist": "specialty if applicable or null",
    "estimated_timeframe": "when to expect improvement or seek care"
}}

Guidelines:
- Include 1-4 possible conditions, ranked by likelihood
- For red flags, include symptoms that require immediate medical attention
- Be specific but cautious in recommendations
- Always emphasize consulting healthcare providers
"""
            
            # Get response from Gemini
            response = self.client.models.generate_content(
                model='gemini-2.5-flash-lite',
                contents=prompt
            )
            
            # Extract JSON from response
            result_text = response.text
            
            # Find JSON in the response (in case there's extra text)
            json_match = re.search(r'\{.*\}', result_text, re.DOTALL)
            if json_match:
                result_data = json.loads(json_match.group())
            else:
                # Try parsing the whole thing
                result_data = json.loads(result_text)
            
            return {
                'success': True,
                'analysis': result_data
            }
            
        except json.JSONDecodeError as e:
            print(f"❌ JSON parsing error: {e}")
            print(f"Raw response: {response.text}")
            return self._fallback_response(symptoms_text)
            
        except Exception as e:
            print(f"❌ Gemini API error: {str(e)}")
            return self._fallback_response(symptoms_text)
    
    def quick_symptom_check(self, symptoms_text):
        """
        Quick symptom check for the landing page - simpler version
        
        Args:
            symptoms_text (str): Brief symptom description
        
        Returns:
            dict: Simplified analysis for quick display
        """
        if not self.client:
            return self._fallback_quick(symptoms_text)
        
        try:
            prompt = f"""
Symptoms: {symptoms_text}

Provide a quick preliminary assessment in this JSON format:
{{
    "disclaimer": "Not medical advice - consult a doctor",
    "urgency": "self-care/consult-doctor/urgent/emergency",
    "possible_conditions": ["condition1", "condition2", "condition3"],
    "brief_advice": "1-2 sentences of general advice",
    "warning_signs": "what would require immediate medical attention"
}}
"""
            
            response = self.client.models.generate_content(
                model='gemini-2.5-flash-lite',
                contents=prompt
            )
            
            json_match = re.search(r'\{.*\}', response.text, re.DOTALL)
            if json_match:
                result_data = json.loads(json_match.group())
            else:
                result_data = json.loads(response.text)
            
            return {
                'success': True,
                'quick_analysis': result_data
            }
            
        except Exception as e:
            print(f"❌ Quick check error: {e}")
            return self._fallback_quick(symptoms_text)
    
    def _fallback_response(self, symptoms_text):
        """Fallback if API fails"""
        return {
            'success': True,
            'analysis': {
                'disclaimer': 'This is for educational purposes only. Please consult a healthcare professional.',
                'urgency_level': 'consult-doctor',
                'possible_conditions': [
                    {
                        'condition': 'Unable to analyze automatically',
                        'description': 'Our AI service is temporarily unavailable.',
                        'common_symptoms': [],
                        'risk_level': 'unknown'
                    }
                ],
                'recommendations': {
                    'immediate_actions': ['Please consult a healthcare provider'],
                    'when_to_see_doctor': ['If symptoms persist or worsen'],
                    'home_care_tips': ['Rest and stay hydrated'],
                    'questions_for_doctor': ['Describe your symptoms to your doctor']
                },
                'red_flags': ['Severe pain', 'Difficulty breathing', 'High fever'],
                'suggested_specialist': None,
                'estimated_timeframe': 'Consult a doctor for proper evaluation'
            }
        }
    
    def _fallback_quick(self, symptoms_text):
        """Fallback for quick check"""
        return {
            'success': True,
            'quick_analysis': {
                'disclaimer': 'Not medical advice - consult a doctor',
                'urgency': 'consult-doctor',
                'possible_conditions': ['Unable to analyze - service unavailable'],
                'brief_advice': 'Please consult a healthcare provider for proper evaluation.',
                'warning_signs': 'Seek immediate care if symptoms worsen'
            }
        }

# Create a singleton instance
symptom_checker = SymptomChecker()