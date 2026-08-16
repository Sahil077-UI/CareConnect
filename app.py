from flask import Flask, render_template
from backend.patient import patient_bp
from backend.doctor import doctor_bp 
from backend.pharmacist import pharmacist_bp
from backend.admin import admin_bp
from backend.support import support_bp
from backend.symptom_checker import symptom_bp
from datetime import timedelta
import os

def create_app():
    app = Flask(__name__)
    app.secret_key = "super_secret_key_change_later"

    @app.template_test('timedelta')
    def is_timedelta(value):
        return isinstance(value, timedelta)
    
    @app.context_processor
    def utility_processor():
        from database.admin.db_admin import get_system_setting
        return dict(get_system_setting=get_system_setting)

    # Register blueprints
    app.register_blueprint(patient_bp)
    app.register_blueprint(doctor_bp)
    app.register_blueprint(pharmacist_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(support_bp)
    app.register_blueprint(symptom_bp)

    # Home page
    @app.route("/")
    def home():
        return render_template("index.html")

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True)