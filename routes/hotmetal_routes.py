from flask import Blueprint, request, jsonify
from db import db, PlanningMaster, HotMetalPlanning, SMSPlanning
from datetime import datetime

# Define the Blueprint
hotmetal_bp = Blueprint('hotmetal_api', __name__)

@hotmetal_bp.route('/api/save_hotmetal', methods=['POST'])
def save_hotmetal():
    """
    Saves or updates Blast Furnace (BF1, BF2) planning data.
    """
    data = request.json
    date_str = data.get('date')
    rows = data.get('rows') # List of: {bf_unit, item_name, customer, plan, actual}

    if not date_str or not rows:
        return jsonify({"status": "error", "message": "Missing date or row data"}), 400

    # 1. Get or Create Planning ID
    plan_date = datetime.strptime(date_str, '%Y-%m-%d').date()
    master = PlanningMaster.query.filter_by(planning_date=plan_date).first()
    
    if not master:
        master = PlanningMaster(planning_date=plan_date)
        db.session.add(master)
        db.session.commit()

    try:
        # 2. Clear existing records for this date
        HotMetalPlanning.query.filter_by(planning_id=master.id).delete()

        # 3. Insert new BF planning data
        for r in rows:
            new_entry = HotMetalPlanning(
                planning_id=master.id,
                bf_unit=r.get('bf_unit'),
                item_name=r.get('item_name'),
                customer=r.get('customer'),
                plan_qty=float(r.get('plan', 0)),
                actual_qty=float(r.get('actual', 0))
            )
            db.session.add(new_entry)

        db.session.commit()
        return jsonify({"status": "success", "message": "Hot Metal Planning saved"})
    
    except Exception as e:
        db.session.rollback()
        return jsonify({"status": "error", "message": str(e)}), 500

@hotmetal_bp.route('/api/get_hotmetal_data/<date>', methods=['GET'])
def get_hotmetal_data(date):
    """
    Fetches BF planning and the read-only SMS Requirements from the Caster module.
    """
    plan_date = datetime.strptime(date, '%Y-%m-%d').date()
    master = PlanningMaster.query.filter_by(planning_date=plan_date).first()

    if not master:
        return jsonify({"bf_planning": [], "sms_requirements": []})

    # Get BF data
    bf_data = HotMetalPlanning.query.filter_by(planning_id=master.id).all()
    
    # Get SMS requirements (Calculated from Caster)
    sms_reqs = SMSPlanning.query.filter_by(planning_id=master.id).all()

    return jsonify({
        "bf_planning": [
            {
                "bf_unit": b.bf_unit,
                "item": b.item_name,
                "customer": b.customer,
                "plan": b.plan_qty,
                "actual": b.actual_qty
            } for b in bf_data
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