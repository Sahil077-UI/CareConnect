from flask import Flask, render_template
from backend.patient import patient_bp
from backend.doctor import doctor_bp 
from backend.pharmacist import pharmacist_bp
from backend.admin import admin_bp
from backend.support import support_bp
from backend.symptom_checker import symptom_bp
from datetime import timedelta
from apscheduler.schedulers.background import BackgroundScheduler
from database.admin.db_admin import generate_system_alerts
import atexit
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
    
    # Start scheduler only in main process (not in reloader)
    if not app.debug or os.environ.get('WERKZEUG_RUN_MAIN') == 'true':
        scheduler = BackgroundScheduler()
        scheduler.add_job(
            func=generate_system_alerts, 
            trigger="interval", 
            hours=6,
            id='system_alerts',
            replace_existing=True
        )
        scheduler.start()
        print("✅ System alerts scheduler started - will run every 6 hours")

        # Shut down the scheduler when exiting the app
        atexit.register(lambda: scheduler.shutdown())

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