from flask import Blueprint, request, jsonify
from db import db, PlanningMaster, CasterPlanning, SMSPlanning
from datetime import datetime

caster_bp = Blueprint('caster_api', __name__)

@caster_bp.route('/api/get_caster_data/<date>', methods=['GET'])
def get_caster_data(date):
    # Ensure date parsing is robust
    try:
        plan_date = datetime.strptime(date, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({"status": "error", "message": "Invalid date format"}), 400

    master = PlanningMaster.query.filter_by(planning_date=plan_date).first()
    if not master:
        return jsonify([]) # Returns empty if no data saved for this specific date yet
    
    # Fetch data specifically linked to this date's Master ID
    results = CasterPlanning.query.filter_by(planning_id=master.id).all()
    return jsonify([{
        "production_unit": r.production_unit,
        "caster_type": r.caster_type,
        "section": r.section,
        "grade": r.grade,
        "customer_type": r.customer_type,
        "plan": r.plan_qty,
        "actual": r.actual_qty,
        "shutdown_hrs": r.shutdown_hrs
    } for r in results])

@caster_bp.route('/api/save_caster', methods=['POST'])
def save_caster():
    try:
        data = request.json
        date_str = data.get('date')
        rows = data.get('rows', [])
        sms_rows = data.get('sms_rows', []) # Data from your screen

        if not date_str:
            return jsonify({"status": "error", "message": "Date is missing"}), 400

        plan_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        master = PlanningMaster.query.filter_by(planning_date=plan_date).first()
        
        if not master:
            master = PlanningMaster(planning_date=plan_date)
            db.session.add(master)
            db.session.commit()

        # 1. Save Caster Rows (includes unit shutdowns, Plan, AND Actual)
        CasterPlanning.query.filter_by(planning_id=master.id).delete()
        for r in rows:
            new_row = CasterPlanning(
                planning_id=master.id,
                production_unit=r['production_unit'],
                caster_type=r.get('caster_type'),
                section=r.get('section'),
                grade=r.get('grade'),
                customer_type=r.get('customer_type'),
                plan_qty=float(r.get('plan', 0)),
                actual_qty=float(r.get('actual', 0)), # FIX: Saving actual column
                shutdown_hrs=float(r.get('shutdown_hrs', 0))
            )
            db.session.add(new_row)

        # 2. Save SMS Planning Table (EXACTLY AS SEEN ON SCREEN)
        SMSPlanning.query.filter_by(planning_id=master.id).delete()
        for s in sms_rows:
            # DO NOT re-calculate here. Save exactly what the user sees.
            db.session.add(SMSPlanning(
                planning_id=master.id,
                furnace_code=s['furnace_code'],
                steel_qty=float(s.get('steel', 0)),
                hm_qty=float(s.get('hm', 0)),
                dri_qty=float(s.get('dri', 0))
            ))
                               
        db.session.commit()
        return jsonify({"status": "success"})

    except Exception as e:
        db.session.rollback()
        return jsonify({"status": "error", "message": str(e)}), 500