# backend/routes/symptom_routes.py
from flask import Blueprint, request, jsonify, render_template
from config.symptom_checker import symptom_checker

symptom_bp = Blueprint('symptom', __name__, url_prefix='/api')

@symptom_bp.route('/check-symptoms', methods=['POST'])
def check_symptoms():
    """API endpoint for symptom checking"""
    try:
        data = request.get_json()
        
        if not data or 'symptoms' not in data:
            return jsonify({'error': 'No symptoms provided'}), 400
        
        symptoms = data.get('symptoms', '')
        age = data.get('age')
        gender = data.get('gender')
        duration = data.get('duration')
        severity = data.get('severity')
        additional_info = data.get('additional_info')
        
        # Validate symptoms
        if not symptoms or len(symptoms.strip()) < 10:
            return jsonify({'error': 'Please provide more detailed symptoms'}), 400
        
        # Get analysis
        result = symptom_checker.analyze_symptoms(
            symptoms_text=symptoms,
            age=age,
            gender=gender,
            duration=duration,
            severity=severity,
            additional_info=additional_info
        )
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@symptom_bp.route('/quick-check', methods=['POST'])
def quick_check():
    """Quick symptom check for landing page"""
    try:
        data = request.get_json()
        symptoms = data.get('symptoms', '')
        
        if not symptoms:
            return jsonify({'error': 'No symptoms provided'}), 400
        
        result = symptom_checker.quick_symptom_check(symptoms)
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@symptom_bp.route('/symptom-checker')
def symptom_checker_page():
    """Render the symptom checker page"""
    return render_template('symptom_checker.html')