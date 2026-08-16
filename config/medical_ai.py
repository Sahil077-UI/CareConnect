#OpenRouter API

import requests
import json
import os
import re
from dotenv import load_dotenv

load_dotenv()

class MedicalAIExtractor:
    def __init__(self):
        print("⚙️ Initializing OpenRouter Medical AI...")
        self.api_key = os.getenv('OPENROUTER_API_KEY')
        self.api_url = "https://openrouter.ai/api/v1/chat/completions"
        
        if not self.api_key:
            print("⚠️  WARNING: OPENROUTER_API_KEY not found")
        else:
            print("✅ OpenRouter initialized!")
    
    def analyze_clinical_note(self, text):
        """Extract medications, diagnoses, and tests from clinical notes"""
        if not self.api_key:
            return self._fallback_extraction(text)
        
        try:
            # UPDATED PROMPT - Now asks for medications, diagnoses, AND tests
            prompt = f"""You are a medical AI assistant. Extract the following from this clinical note:
1. MEDICATIONS (drug names with dosages if mentioned)
2. DIAGNOSES (medical conditions, diseases)
3. TESTS/LABS (lab tests, procedures, vital signs)

Clinical Note: {text}

Return ONLY a valid JSON object with this exact structure:
{{
    "medications": ["list of medication names with dosages"],
    "diagnoses": ["list of diagnosis names"],
    "tests": ["list of lab tests, procedures, and vital signs"]
}}

Rules:
- Medications: Include drug names (e.g., Metformin, Lisinopril, Warfarin)
- Diagnoses: Include conditions and diseases (e.g., Diabetes, Hypertension, Heart Failure)
- Tests: Include lab tests (HbA1c, Creatinine, INR), vital signs (Blood Pressure, Heart Rate), procedures (Echocardiogram, ECG)
- If a category has no items, use an empty array []
- Do not include any other text, only the JSON object"""

            print(f"🔍 Sending to OpenRouter for analysis...")
            
            response = requests.post(
                self.api_url,
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": "http://localhost:5000",
                    "X-Title": "Hospital Management System"
                },
                json={
                    "model": "openai/gpt-3.5-turbo",
                    "messages": [
                        {"role": "system", "content": "You are a medical text analyzer. Always respond with valid JSON only."},
                        {"role": "user", "content": prompt}
                    ],
                    "temperature": 0.1,
                    "max_tokens": 800
                },
                timeout=15
            )
            
            if response.status_code == 200:
                result = response.json()
                content = result['choices'][0]['message']['content']
                print(f"📥 Received response from OpenRouter")
                
                # Parse JSON from response
                json_match = re.search(r'\{.*\}', content, re.DOTALL)
                if json_match:
                    data = json.loads(json_match.group())
                    
                    # Format the response with confidence scores
                    return {
                        'medications': [{'text': m, 'confidence': 0.95} for m in data.get('medications', [])],
                        'diagnoses': [{'text': d, 'confidence': 0.95} for d in data.get('diagnoses', [])],
                        'tests': [{'text': t, 'confidence': 0.90} for t in data.get('tests', [])],
                        'protected_health_info': []
                    }
            
            print(f"⚠️ API returned status {response.status_code}, using fallback")
            return self._fallback_extraction(text)
            
        except Exception as e:
            print(f"❌ Error in API call: {e}")
            return self._fallback_extraction(text)
    
    def _fallback_extraction(self, text):
        """Enhanced fallback with test extraction"""
        print("⚠️ Using fallback rule-based extraction")
        
        text_lower = text.lower()
        medications = []
        diagnoses = []
        tests = []
        
        # Common medications database (expanded)
        common_meds = [
            'metformin', 'lisinopril', 'atorvastatin', 'amoxicillin', 'ibuprofen',
            'warfarin', 'furosemide', 'metoprolol', 'gabapentin', 'allopurinol',
            'omeprazole', 'aspirin', 'clavam', 'augmentin', 'co-amoxiclav',
            'paracetamol', 'acetaminophen', 'codeine', 'morphine', 'insulin'
        ]
        
        # Common diagnoses (expanded)
        common_diag = [
            'diabetes', 'hypertension', 'hyperlipidemia', 'asthma', 'arthritis',
            'heart failure', 'cad', 'coronary artery disease', 'ckd', 'kidney disease',
            'gout', 'osteoarthritis', 'sleep apnea', 'gerd', 'anemia', 'copd',
            'pneumonia', 'uti', 'covid', 'influenza', 'migraine', 'depression'
        ]
        
        # Common tests/labs (NEW)
        common_tests = [
            'hbA1c', 'a1c', 'glucose', 'creatinine', 'bun', 'potassium', 'sodium',
            'cholesterol', 'ldl', 'hdl', 'triglycerides', 'inr', 'hemoglobin',
            'hematocrit', 'wbc', 'platelets', 'troponin', 'bnp', 'blood pressure',
            'heart rate', 'temperature', 'respiratory rate', 'o2 saturation',
            'ecg', 'ekg', 'echocardiogram', 'echo', 'stress test', 'x-ray',
            'mri', 'ct scan', 'ultrasound', 'cbc', 'bmp', 'cmp', 'lipid panel'
        ]
        
        # Extract medications
        for med in common_meds:
            if med in text_lower:
                # Try to find dosage
                dosage_pattern = r'\d+\s*(mg|mcg|g|ml)'
                dosage_match = re.search(dosage_pattern, text_lower)
                dosage = f" {dosage_match.group()}" if dosage_match else ""
                medications.append({'text': med.title() + dosage, 'confidence': 0.7})
        
        # Extract diagnoses
        for diag in common_diag:
            if diag in text_lower:
                diagnoses.append({'text': diag.title(), 'confidence': 0.7})
        
        # Extract tests
        for test in common_tests:
            if test in text_lower:
                tests.append({'text': test.title() if test.isalpha() else test, 'confidence': 0.7})
        
        # Remove duplicates while preserving order
        medications = self._deduplicate(medications)
        diagnoses = self._deduplicate(diagnoses)
        tests = self._deduplicate(tests)
        
        print(f"✅ Fallback extracted: {len(medications)} meds, {len(diagnoses)} diagnoses, {len(tests)} tests")
        
        return {
            'medications': medications,
            'diagnoses': diagnoses,
            'tests': tests,
            'protected_health_info': []
        }
    
    def _deduplicate(self, items):
        """Remove duplicate items based on text"""
        seen = set()
        unique = []
        for item in items:
            if item['text'].lower() not in seen:
                seen.add(item['text'].lower())
                unique.append(item)
        return unique