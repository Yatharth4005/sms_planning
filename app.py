import pandas as pd # Ensure you have run: pip install pandas openpyxl
from flask import Flask, render_template, request, redirect, url_for, jsonify, session, g
from db import db, SectionMaster, User 

from routes.section_routes import section_bp
from routes.caster_routes import caster_bp
from routes.sms_routes import sms_bp
from routes.hotmetal_routes import hotmetal_bp
from routes.dri_routes import dri_bp
from routes.mill_routes import mill_bp
from routes.caster_monthly_routes import monthly_bp
from routes.steel_setting_routes import steel_setting_bp 
from routes.steel_monthly_routes import steel_monthly_bp
from routes.blast_monthly_routes import blast_monthly_bp
from routes.dri_monthly_routes import dri_monthly_bp
from routes.summary_routes import summary_bp
from routes.caster_month_plan_route import caster_plan_bp
from routes.osp_routes import osp_bp
from routes.solver_routes import solver_bp
from routes.sms_dashboard_routes import sms_dashboard_bp
from routes.kiln_routes import kiln_bp
from routes.dri_prod_daily_routes import dri_prod_daily_bp
from routes.dri_prod_month_plan_routes import dri_prod_month_plan_bp
from routes.dri_production import dri_analysis_bp
from routes.hm_production import hm_production_bp
from routes.dri_deviation_routes import dri_deviation_bp
from routes.auth_routes import auth_bp

app = Flask(__name__)

import os
app.secret_key = os.environ.get('SECRET_KEY', 'jindal_steel_sms_planning_secret_key_2026')
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'postgresql://samayak:samayak@localhost:5432/steel_plant_planning')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db.init_app(app)

with app.app_context():
    db.create_all()
    print("Database tables synchronized successfully.")
    
    # Seed default admin user
    from werkzeug.security import generate_password_hash
    admin_email = 'lalit.goyal@jindalsteel.in'
    admin = User.query.filter_by(email=admin_email).first()
    if not admin:
        admin = User(
            email=admin_email,
            password_hash=generate_password_hash('SMSPlanning@2026'),
            role='admin',
            status='approved'
        )
        db.session.add(admin)
        db.session.commit()
        print("Default Admin user seeded successfully.")

# Authentication hook
@app.before_request
def check_login():
    # Allow static assets and auth endpoints without login
    if request.endpoint:
        if request.endpoint.startswith('static') or request.endpoint in ['auth.login', 'auth.register', 'auth.forgot_password', 'auth.reset_password']:
            return
    
    # Redirect unauthenticated requests to login page
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))

app.register_blueprint(auth_bp)
app.register_blueprint(section_bp)
# Register Blueprints
app.register_blueprint(caster_bp)
app.register_blueprint(sms_bp)
app.register_blueprint(hotmetal_bp)
app.register_blueprint(dri_bp)
app.register_blueprint(mill_bp)
app.register_blueprint(monthly_bp)
app.register_blueprint(steel_setting_bp)
app.register_blueprint(steel_monthly_bp)
app.register_blueprint(blast_monthly_bp)
app.register_blueprint(dri_monthly_bp)
app.register_blueprint(summary_bp)
app.register_blueprint(caster_plan_bp)
app.register_blueprint(osp_bp)
app.register_blueprint(solver_bp)
app.register_blueprint(sms_dashboard_bp)
app.register_blueprint(kiln_bp)
app.register_blueprint(dri_prod_daily_bp)
app.register_blueprint(dri_prod_month_plan_bp)
app.register_blueprint(dri_analysis_bp)
app.register_blueprint(hm_production_bp)
app.register_blueprint(dri_deviation_bp)


@app.route('/')
def dashboard():
    return render_template('dashboard.html', title="Dashboard")

@app.route('/sms_dashboard')
def sms_dashboard():
    return render_template('sms_dashboard.html', title="SMS Dashboard")  

@app.route('/summary')
def summary():
    return render_template('summary.html', title="Summary Page")

@app.route('/steel_planning')
def steel_planning():
    return render_template('steel_planning.html', title="Steel Planning")


@app.route('/osp')
def osp():
    return render_template('osp.html', title="OSP - Operations Planning")    



@app.route('/plan_output')
def plan_output():
    # This serves the new page with the big table
    # The parameters are handled by JavaScript on the frontend via window.location.search
    return render_template('plan_output.html')

@app.route('/sms_caster_monthly')
def sms_caster_monthly():
    return render_template('sms_caster_monthly.html', title="Monthly Planning")

@app.route('/monthly')
def monthly():
    return render_template('monthly.html', title="Monthly Planning")

@app.route('/caster_month_plan')
def caster_month_plan():
    return render_template('caster_month_plan.html', title="Caster Monthly Planning")


@app.route('/planning')
def planning():
    return render_template('planning.html', title="Planning Board")

@app.route('/hot_metal')
def hot_metal():
    return render_template('hot_metal.html', title="Hot Metal Planning")

@app.route('/blast_monthly')
def blast_monthly():
    return render_template('blast_monthly.html', title="Blast Furnace Planning")


@app.route('/dri_planning')
def dri_planning():
    return render_template('dri_planning.html', title="DRI Planning")

@app.route('/dri_monthly')
def dri_monthly():
    return render_template('dri_monthly.html', title="DRI Monthly") 

# @app.route('/dri_prod_month_plan')
# def dri_prod_month_plan():
#     return render_template('dri_prod_month_plan.html')


@app.route('/mill_planning')
def mill_planning():
    return render_template('mill_planning.html', title="Mill Planning")


@app.route('/grade')
def grade():
    return render_template('grade.html', title="Grade")   



@app.route('/section_master')
def section_master():
    return render_template('section_master.html', title="Section Master")

@app.route('/solver')
def solver():
    return render_template('solver.html', title="Solver")

@app.route('/kiln_operations')
def kiln_operations():
    return render_template('kiln_operations.html', title="Kiln Operations")

@app.route('/dri_prod_daily')
def dri_prod_daily():
    return render_template('dri_prod_daily.html', title="DRI Production Monthly")

@app.route('/dri_prod_month_plan')
def dri_prod_month_plan():
    return render_template('dri_prod_month_plan.html', title="DRI Production Yearly")

@app.route('/dri_production')
def dri_production():
    return render_template('dri_production.html', title="DRI Production Analysis")

@app.route('/hm_production')
def hm_production():
    return render_template('hm_production.html', title="HOT METAL Production Analysis")

@app.route('/dri_deviation')
def dri_deviation():
    return render_template('dri_deviation.html', title="DRI Deviation - ABP/OSP")

if __name__ == '__main__':
    with app.app_context():
        # This will now connect to the remote host and create tables
        db.create_all()
        print("Database tables synchronized successfully.")
    app.run(host='0.0.0.0', port=5019, debug=True)