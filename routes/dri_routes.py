from flask import Blueprint, request, jsonify
from db import db, PlanningMaster, DRIPlanning, SMSPlanning
from datetime import datetime

# Define the Blueprint
dri_bp = Blueprint('dri_api', __name__)

@dri_bp.route('/api/save_dri', methods=['POST'])
def save_dri():
    """
    Saves or updates Kiln-specific planning data.
    Linked to planning_master via planning_id.
    """
    data = request.json
    date_str = data.get('date')
    kiln_rows = data.get('rows') # List of objects: {kiln_name, customer, plan, actual, status}

    if not date_str or not kiln_rows:
        return jsonify({"status": "error", "message": "Missing date or row data"}), 400

    # 1. Get the Planning ID for the selected date
    plan_date = datetime.strptime(date_str, '%Y-%m-%d').date()
    master = PlanningMaster.query.filter_by(planning_date=plan_date).first()
    
    if not master:
        # If no plan exists for this date, create the master entry
        master = PlanningMaster(planning_date=plan_date)
        db.session.add(master)
        db.session.commit()

    try:
        # 2. Clear existing DRI records for this date to prevent duplicates
        DRIPlanning.query.filter_by(planning_id=master.id).delete()

        # 3. Insert new Kiln data from the UI
        for r in kiln_rows:
            new_kiln_entry = DRIPlanning(
                planning_id=master.id,
                kiln_name=r.get('kiln_name'),
                customer=r.get('customer'), # ADD THIS LINE
                plan_qty=float(r.get('plan', 0)),
                actual_qty=float(r.get('actual', 0))
            )
            db.session.add(new_kiln_entry)

        db.session.commit()
        return jsonify({"status": "success", "message": "DRI Planning saved successfully"})
    
    except Exception as e:
        db.session.rollback()
        return jsonify({"status": "error", "message": str(e)}), 500

@dri_bp.route('/api/get_dri_data/<date>', methods=['GET'])
def get_dri_data(date):
    """
    Fetches both Kiln data and the SMS requirement data for the DRI page.
    Requirement 5 & 7: Dynamically fetch based on selected date.
    """
    plan_date = datetime.strptime(date, '%Y-%m-%d').date()
    master = PlanningMaster.query.filter_by(planning_date=plan_date).first()

    if not master:
        return jsonify({"kilns": [], "sms_requirements": []})

    # Fetch saved Kiln data
    kilns = DRIPlanning.query.filter_by(planning_id=master.id).all()
    
    # Fetch SMS Requirements (Calculated originally from Caster)
    sms_reqs = SMSPlanning.query.filter_by(planning_id=master.id).all()

    return jsonify({
        "kilns": [
            {
                "kiln_name": k.kiln_name,
                "customer": k.customer, # ADD THIS LINE
                "plan": k.plan_qty,
                "actual": k.actual_qty
            } for k in kilns
        ],
        "sms_requirements": [
            {
                "furnace": s.furnace_code,
                "steel": s.steel_qty,
                "hm": s.hm_qty,
                "dri": s.dri_qty
            } for s in sms_reqs
        ]
    })